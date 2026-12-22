// End-to-end precompile-backed proof on the Hooke-verifier CloakVest deployment:
//   0. fund the vault with encrypted cVEST (public demo mint)
//   1. createAllocation with company PQ key registered (encrypted amount via Zama relayer)
//   2. beneficiary CLAIM authorized by a real ML-DSA-65 signature — verified by the
//      Hooke precompile inside the vault, at precompile cost instead of ~9.3M gas of Solidity
//   3. grantAudit authorized by a real ML-DSA-65 company signature (precompile-verified)
//   4. cancel authorized by a real ML-DSA-65 company signature (precompile-verified)
// Prints tx hashes + gas used for the README proof section.
// usage: copy into web/ and run: node pq_full_proof.mjs
import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js'
import { ethers } from 'ethers'

const store = new Map()
globalThis.localStorage = {
  getItem: k => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => void store.set(k, String(v)),
  removeItem: k => void store.delete(k),
}

const { createConfig } = await import('@zama-fhe/sdk/viem')
const { ZamaSDK } = await import('@zama-fhe/sdk')
const { web } = await import('@zama-fhe/sdk/web')
const { bscTestnet } = await import('@zama-fhe/sdk/chains')
const { createPublicClient, createWalletClient, http } = await import('viem')
const { privateKeyToAccount } = await import('viem/accounts')

const VEST = '0x1AB8148aA5892E6f0c0D9D2F7fE4e9711B687FC7'
const TOKEN = '0x1Ad412c888ABBCf34aAfed298473558c58f4Ce22'
const RPC = 'https://data-seed-prebsc-1-s1.binance.org:8545'
// shared testnet-only demo wallet (same one the app uses — holds no value)
const KEY = '0x866c694544ba39476967009fa3c2ca0b43f329b6f9d6f73306ae3561229c1368'

const rpc = new ethers.JsonRpcProvider(RPC)
const wallet = new ethers.Wallet(KEY, rpc)
console.log('demo wallet:', wallet.address, 'bal:', ethers.formatEther(await rpc.getBalance(wallet.address)))

const account = privateKeyToAccount(KEY)
const chain = { ...bscTestnet, rpcUrls: { default: { http: [RPC] } } }
const storage = {
  get: k => Promise.resolve(store.get('zama_' + k) ?? null),
  set: (k, v) => { store.set('zama_' + k, v); return Promise.resolve() },
  delete: k => { store.delete('zama_' + k); return Promise.resolve() },
  getItem: k => Promise.resolve(store.get('zama_' + k) ?? null),
  setItem: (k, v) => { store.set('zama_' + k, v); return Promise.resolve() },
  removeItem: k => { store.delete('zama_' + k); return Promise.resolve() },
}
const sdk = new ZamaSDK(createConfig({
  chains: [chain],
  publicClient: createPublicClient({ chain, transport: http() }),
  walletClient: createWalletClient({ account, chain, transport: http() }),
  storage,
  relayers: { [bscTestnet.id]: web() },
}))

const companyKeys = ml_dsa65.keygen(ethers.getBytes(ethers.keccak256(ethers.toUtf8Bytes('cloakvest-company-proof-seed'))))
const beneKeys = ml_dsa65.keygen(ethers.getBytes(ethers.keccak256(ethers.toUtf8Bytes('cloakvest-beneficiary-proof-seed'))))
const companyKeyHash = ethers.keccak256(companyKeys.publicKey)
const beneKeyHash = ethers.keccak256(beneKeys.publicKey)

const VEST_ABI = [
  'function createAllocation(bytes32 encryptedAmount, bytes inputProof, bytes32 pqKeyHash, bytes32 companyPqKeyHash, uint64 unlockTime) returns (uint256)',
  'function claim(uint256 id, bytes publicKey, bytes signature)',
  'function cancel(uint256 id, bytes publicKey, bytes signature)',
  'function grantAudit(uint256 id, address auditor, bytes publicKey, bytes signature)',
  'function actionDigest(string action, uint256 id, address target) view returns (bytes32)',
  'function claimDigest(uint256 id, address claimant) view returns (bytes32)',
]
const TOKEN_ABI = ['function mint(address to, bytes32 encryptedAmount, bytes inputProof)']
const vest = new ethers.Contract(VEST, VEST_ABI, wallet)
const token = new ethers.Contract(TOKEN, TOKEN_ABI, wallet)

async function encryptFor(contractAddress, value) {
  return sdk.encrypt({
    values: [{ value: BigInt(value), type: 'euint64' }],
    contractAddress,
    userAddress: wallet.address,
  })
}

// --- 0. fund the vault: mint 1,000,000 cVEST (encrypted) directly to it ---
console.log('encrypting vault funding via Zama relayer…')
const encFund = await encryptFor(TOKEN, 1_000_000_000000) // 1M tokens, 6 decimals
console.log('minting encrypted cVEST to the vault…')
const tx0 = await token.mint(VEST, encFund.encryptedValues[0], encFund.inputProof)
const r0 = await tx0.wait()
console.log('FUND_TX=' + tx0.hash, 'gas', r0.gasUsed.toString())

// --- 1. create allocation: 42,000 cVEST, unlocked immediately ---
console.log('encrypting allocation amount…')
const enc = await encryptFor(VEST, 42_000_000000)
const unlock = Math.floor(Date.now() / 1000) - 30
const tx1 = await vest.createAllocation(enc.encryptedValues[0], enc.inputProof, beneKeyHash, companyKeyHash, unlock)
const r1 = await tx1.wait()
console.log('CREATE_TX=' + tx1.hash, 'gas', r1.gasUsed.toString())
const id = 0

// --- 2. beneficiary claim: ML-DSA verified by the HOOKE PRECOMPILE inside the vault ---
const digestClaim = await vest.claimDigest(id, wallet.address)
const sigClaim = ml_dsa65.sign(ethers.getBytes(digestClaim), beneKeys.secretKey)
console.log('claim digest signed with ML-DSA-65 — sending claim…')
const tx2 = await vest.claim(id, beneKeys.publicKey, sigClaim)
const r2 = await tx2.wait()
console.log('CLAIM_TX=' + tx2.hash, 'gas', r2.gasUsed.toString(), '← precompile-verified (Solidity path was ~9.3M)')

// --- 3. second allocation for audit+cancel proofs ---
const tx1b = await vest.createAllocation(enc.encryptedValues[0], enc.inputProof, beneKeyHash, companyKeyHash, unlock)
await tx1b.wait()
const id2 = 1
console.log('CREATE2_TX=' + tx1b.hash)

// --- 4. PQ-signed grantAudit ---
const digestA = await vest.actionDigest('audit', id2, wallet.address)
const sigA = ml_dsa65.sign(ethers.getBytes(digestA), companyKeys.secretKey)
const tx3 = await vest.grantAudit(id2, wallet.address, companyKeys.publicKey, sigA)
const r3 = await tx3.wait()
console.log('AUDIT_TX=' + tx3.hash, 'gas', r3.gasUsed.toString())

// --- 5. PQ-signed cancel ---
const digestC = await vest.actionDigest('cancel', id2, ethers.ZeroAddress)
const sigC = ml_dsa65.sign(ethers.getBytes(digestC), companyKeys.secretKey)
const tx4 = await vest.cancel(id2, companyKeys.publicKey, sigC)
const r4 = await tx4.wait()
console.log('CANCEL_TX=' + tx4.hash, 'gas', r4.gasUsed.toString())
console.log('PROOF COMPLETE — all actions precompile-verified on the Hooke deployment')
