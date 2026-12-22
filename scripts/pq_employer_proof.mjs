// End-to-end PQ employer proof on the live upgraded CloakVest:
//   1. createAllocation with company PQ key registered (encrypted amount via Zama relayer)
//   2. grantAudit authorized by a REAL ML-DSA-65 company signature
//   3. cancel authorized by a REAL ML-DSA-65 company signature
// Prints tx hashes for the README proof section.
// usage: node scripts/pq_employer_proof.mjs  (run from web/ so node_modules resolve)
import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js'
import { ethers } from 'ethers'

// localStorage shim for the SDK (node has none)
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

const VEST = '0x14EAd2CDBD266C86113f8933b4527675BD9D3778'
const RPC = 'https://data-seed-prebsc-1-s1.binance.org:8545'
// shared testnet-only demo wallet (same one the app uses — holds no value)
const KEY = '0x866c694544ba39476967009fa3c2ca0b43f329b6f9d6f73306ae3561229c1368'

const rpc = new ethers.JsonRpcProvider(RPC)
const wallet = new ethers.Wallet(KEY, rpc)
console.log('demo wallet:', wallet.address)

// --- SDK ---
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

// --- PQ identities ---
const companyKeys = ml_dsa65.keygen(ethers.getBytes(ethers.keccak256(ethers.toUtf8Bytes('cloakvest-company-proof-seed'))))
const beneKeys = ml_dsa65.keygen(ethers.getBytes(ethers.keccak256(ethers.toUtf8Bytes('cloakvest-beneficiary-proof-seed'))))
const companyKeyHash = ethers.keccak256(companyKeys.publicKey)
const beneKeyHash = ethers.keccak256(beneKeys.publicKey)
console.log('company pqKeyHash:', companyKeyHash)

const VEST_ABI = [
  'function createAllocation(bytes32 encryptedAmount, bytes inputProof, bytes32 pqKeyHash, bytes32 companyPqKeyHash, uint64 unlockTime) returns (uint256)',
  'function cancel(uint256 id, bytes publicKey, bytes signature)',
  'function grantAudit(uint256 id, address auditor, bytes publicKey, bytes signature)',
  'function actionDigest(string action, uint256 id, address target) view returns (bytes32)',
  'function companyKeyOf(uint256 id) view returns (bytes32)',
]
const vest = new ethers.Contract(VEST, VEST_ABI, wallet)

// --- 1. encrypt + create ---
console.log('encrypting amount via Zama relayer…')
const enc = await sdk.encrypt({
  values: [{ value: BigInt(42000000), type: 'euint64' }],
  contractAddress: VEST,
  userAddress: wallet.address,
})
const unlock = Math.floor(Date.now() / 1000) + 365 * 86400
console.log('sending createAllocation…')
const tx1 = await vest.createAllocation(enc.encryptedValues[0], enc.inputProof, beneKeyHash, companyKeyHash, unlock)
const r1 = await tx1.wait()
console.log('CREATE_TX=' + tx1.hash, 'gas', r1.gasUsed.toString())

const id = 0 // fresh deployment — first allocation
console.log('companyKeyOf(0):', await vest.companyKeyOf(0), '== registered:', companyKeyHash)

// --- 2. PQ-signed grantAudit ---
const digestA = await vest.actionDigest('audit', id, wallet.address)
const sigA = ml_dsa65.sign(ethers.getBytes(digestA), companyKeys.secretKey)
console.log('audit digest signed with ML-DSA-65, sig bytes:', sigA.length)
const tx2 = await vest.grantAudit(id, wallet.address, companyKeys.publicKey, sigA)
await tx2.wait()
console.log('AUDIT_TX=' + tx2.hash)

// --- 3. PQ-signed cancel ---
const digestC = await vest.actionDigest('cancel', id, ethers.ZeroAddress)
const sigC = ml_dsa65.sign(ethers.getBytes(digestC), companyKeys.secretKey)
const tx3 = await vest.cancel(id, companyKeys.publicKey, sigC)
await tx3.wait()
console.log('CANCEL_TX=' + tx3.hash)
console.log('PROOF COMPLETE — all three txs on the upgraded contract')
