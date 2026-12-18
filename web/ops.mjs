// ops: create THE shared demo wallet, fund it with tBNB, mint a big confidential balance to the vault
import { ethers } from 'ethers';
import fs from 'fs';
import { createConfig } from '@zama-fhe/sdk/viem';
import { ZamaSDK } from '@zama-fhe/sdk';
import { web } from '@zama-fhe/sdk/web';
import { bscTestnet } from '@zama-fhe/sdk/chains';
import { createPublicClient, createWalletClient, http } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';

const RPC = 'https://data-seed-prebsc-1-s1.binance.org:8545';
const VEST = '0xf29e8D588b277Dbcab18C41262B2781cDbF3D816';
const TOKEN = '0xcced5fB88F58f93C362A747510075C014d277071';
const key = '0x' + fs.readFileSync(process.env.HOME + '/repos/cloakvest/.secrets/deployer.key', 'utf8').trim();
const provider = new ethers.JsonRpcProvider(RPC);
const wallet = new ethers.Wallet(key, provider);

// deterministic shared demo key — NOT secret, it's a public testnet demo wallet
const demoKey = ethers.keccak256(ethers.toUtf8Bytes('cloakvest-shared-demo-wallet-v1'));
const demo = new ethers.Wallet(demoKey, provider);
console.log('shared demo wallet:', demo.address);

const demoBal = await provider.getBalance(demo.address);
if (demoBal < ethers.parseEther('0.004')) {
  const tx = await wallet.sendTransaction({ to: demo.address, value: ethers.parseEther('0.005') });
  await tx.wait();
  console.log('funded demo wallet with 0.005 tBNB');
} else console.log('demo wallet already funded:', ethers.formatEther(demoBal));

// mint a big confidential balance to the vault (1e9 units) so demos never run dry
const chain = { ...bscTestnet, rpcUrls: { default: { http: [RPC] } } };
const account = privateKeyToAccount(key);
const publicClient = createPublicClient({ chain, transport: http(RPC) });
const walletClient = createWalletClient({ chain, transport: http(RPC), account });
const mem = new Map();
const sdk = new ZamaSDK(createConfig({ chains: [chain], publicClient, walletClient, storage: {
  getItem: async k => mem.get(k) ?? null, setItem: async (k,v) => { mem.set(k,v) }, removeItem: async k => { mem.delete(k) },
}, relayers: { [bscTestnet.id]: web() } }));
const enc = await sdk.encrypt({ values: [{ value: 1_000_000_000_000n, type: 'euint64' }], contractAddress: TOKEN, userAddress: wallet.address });
const token = new ethers.Contract(TOKEN, ['function mint(address to, bytes32 encryptedAmount, bytes inputProof)'], wallet);
const tx2 = await token.mint(VEST, enc.encryptedValues[0], enc.inputProof);
await tx2.wait();
console.log('vault topped up with 1e12 encrypted units');
console.log('deployer balance now:', ethers.formatEther(await provider.getBalance(wallet.address)));
console.log('DEMO_KEY_FOR_FRONTEND=' + demoKey);
