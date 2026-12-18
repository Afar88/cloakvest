// end-to-end: encrypt allocation amount (Zama), create on-chain, fund vault, PQ-claim it.
import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js';
import { ethers } from 'ethers';
import { createConfig } from '@zama-fhe/sdk/viem';
import { ZamaSDK } from '@zama-fhe/sdk';
import { web } from '@zama-fhe/sdk/web';
import { bscTestnet } from '@zama-fhe/sdk/chains';
import { createPublicClient, createWalletClient, http } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import fs from 'fs';

const RPC = 'https://data-seed-prebsc-1-s1.binance.org:8545';
const VEST = '0xf29e8D588b277Dbcab18C41262B2781cDbF3D816';
const TOKEN = '0xcced5fB88F58f93C362A747510075C014d277071';
const key = '0x' + fs.readFileSync(process.env.HOME + '/repos/cloakvest/.secrets/deployer.key', 'utf8').trim();
const provider = new ethers.JsonRpcProvider(RPC);
const wallet = new ethers.Wallet(key, provider);
console.log('deployer:', wallet.address, 'bal:', ethers.formatEther(await provider.getBalance(wallet.address)));

const chain = { ...bscTestnet, rpcUrls: { default: { http: [RPC] } } };
const account = privateKeyToAccount(key);
const publicClient = createPublicClient({ chain, transport: http(RPC) });
const walletClient = createWalletClient({ chain, transport: http(RPC), account });
const storage = new Map();
const storageShim = {
  getItem: async (k) => storage.get(k) ?? null,
  setItem: async (k, v) => { storage.set(k, v); },
  removeItem: async (k) => { storage.delete(k); },
};
const sdk = new ZamaSDK(createConfig({ chains: [chain], publicClient, walletClient, storage: storageShim, relayers: { [bscTestnet.id]: web() } }));
console.log('sdk ready');

// 1. encrypt 1000 for the vest contract
const enc = await sdk.encrypt({ values: [{ value: 1000n, type: 'euint64' }], contractAddress: VEST, userAddress: wallet.address });
console.log('encrypted allocation amount, handle:', enc.encryptedValues[0].slice(0, 20) + '...');

// 2. ML-DSA keypair (beneficiary)
const seed = ethers.getBytes(ethers.keccak256(ethers.toUtf8Bytes('cloakvest-demo-heir-seed')));
const keys = ml_dsa65.keygen(seed);
const pqKeyHash = ethers.keccak256(keys.publicKey);

// 3. create allocation, unlock in 5 seconds
const vestAbi = [
  'function createAllocation(bytes32 encryptedAmount, bytes inputProof, bytes32 pqKeyHash, uint64 unlockTime) returns (uint256)',
  'function claim(uint256 id, bytes publicKey, bytes signature)',
  'function claimDigest(uint256 id, address claimant) view returns (bytes32)',
  'function allocations(uint256) view returns (bytes32 amount, bytes32 pqKeyHash, address company, uint64 unlockTime, bool claimed, bool cancelled)',
];
const vest = new ethers.Contract(VEST, vestAbi, wallet);
const now = Math.floor(Date.now() / 1000);
const tx1 = await vest.createAllocation(enc.encryptedValues[0], enc.inputProof, pqKeyHash, now + 5);
const rc1 = await tx1.wait();
console.log('allocation created, gas:', rc1.gasUsed.toString(), 'id: 0 (first)');

// 4. fund vault: mint confidential tokens directly to vest contract
const enc2 = await sdk.encrypt({ values: [{ value: 5000n, type: 'euint64' }], contractAddress: TOKEN, userAddress: wallet.address });
const tokenAbi = ['function mint(address to, bytes32 encryptedAmount, bytes inputProof)'];
const token = new ethers.Contract(TOKEN, tokenAbi, wallet);
const tx2 = await token.mint(VEST, enc2.encryptedValues[0], enc2.inputProof);
const rc2 = await tx2.wait();
console.log('vault funded, gas:', rc2.gasUsed.toString());

// 5. wait for unlock, then claim with PQ signature
await new Promise(r => setTimeout(r, 6000));
const digest = await vest.claimDigest(0, wallet.address);
const sig = ml_dsa65.sign(ethers.getBytes(digest), keys.secretKey);
console.log('signed digest, submitting claim (big gas — ML-DSA in solidity)...');
const tx3 = await vest.claim(0, keys.publicKey, sig, { gasLimit: 30_000_000 });
const rc3 = await tx3.wait();
console.log('CLAIM SUCCESS — gas used:', rc3.gasUsed.toString(), 'tx:', rc3.hash);
const alloc = await vest.allocations(0);
console.log('allocation claimed flag:', alloc.claimed);
console.log('E2E COMPLETE');
