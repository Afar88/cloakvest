import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js';
import { ethers } from 'ethers';
import fs from 'fs';
const RPC = 'https://data-seed-prebsc-1-s1.binance.org:8545';
const VEST = '0xf29e8D588b277Dbcab18C41262B2781cDbF3D816';
const key = '0x' + fs.readFileSync(process.env.HOME + '/repos/cloakvest/.secrets/deployer.key', 'utf8').trim();
const provider = new ethers.JsonRpcProvider(RPC);
const wallet = new ethers.Wallet(key, provider);
const vestAbi = [
  'function claim(uint256 id, bytes publicKey, bytes signature)',
  'function claimDigest(uint256 id, address claimant) view returns (bytes32)',
];
const vest = new ethers.Contract(VEST, vestAbi, wallet);
const seed = ethers.getBytes(ethers.keccak256(ethers.toUtf8Bytes('cloakvest-demo-heir-seed')));
const keys = ml_dsa65.keygen(seed);
const digest = await vest.claimDigest(0, wallet.address);
const sig = ml_dsa65.sign(ethers.getBytes(digest), keys.secretKey);
try {
  const est = await vest.claim.estimateGas(0, keys.publicKey, sig);
  console.log('claim estimateGas:', est.toString(), '=', (Number(est)/1e6).toFixed(2), 'M gas — cap is 16.78M');
} catch (e) {
  console.log('estimate failed:', e.message.slice(0, 150));
}
