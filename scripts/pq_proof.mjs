// PQ proof-of-concept: generate ML-DSA-65 keypair in JS, sign a digest,
// verify ON-CHAIN on BSC testnet via the deployed Solidity verifier.
// usage: node scripts/pq_proof.mjs <verifierAddress> [factoryAddress]
import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js';
import { ethers } from 'ethers';

const [verifierAddr] = process.argv.slice(2);
if (!verifierAddr) { console.error('need verifier address'); process.exit(1); }

const rpc = new ethers.JsonRpcProvider('https://data-seed-prebsc-1-s1.binance.org:8545');

// deterministic demo key (production: random, stored in browser)
const seed = ethers.getBytes(ethers.keccak256(ethers.toUtf8Bytes('cloakvest-demo-heir-seed')));
const keys = ml_dsa65.keygen(seed);
console.log('ML-DSA-65 public key bytes:', keys.publicKey.length);
console.log('pqKeyHash (keccak256 of pubkey):', ethers.keccak256(keys.publicKey));

// sign a 32-byte digest the way the contract does: keccak256(chainid, vault, id, claimant)
const chainid = 97;
const vault = ethers.getAddress('0x000000000000000000000000000000000000dEaD'); // placeholder for proof
const id = 0;
const claimant = ethers.getAddress('0x85859E51495EA1f90238BF9b2673b215bf1a18Ff');
const digest = ethers.getBytes(ethers.keccak256(ethers.AbiCoder.defaultAbiCoder().encode(
  ['uint256', 'address', 'uint256', 'address'], [chainid, vault, id, claimant])));

const sig = ml_dsa65.sign(digest, keys.secretKey);
console.log('signature bytes:', sig.length);
console.log('local roundtrip:', ml_dsa65.verify(sig, digest, keys.publicKey));

// on-chain verification (read-only call — no gas needed!)
const abi = ['function verify(uint8 set, bytes publicKey, bytes message, bytes signature) view returns (bool)'];
const verifier = new ethers.Contract(verifierAddr, abi, rpc);
try {
  const ok = await verifier.verify(1, keys.publicKey, digest, sig);
  console.log('ON-CHAIN verification result:', ok);
  const bad = await verifier.verify(1, keys.publicKey, ethers.getBytes(ethers.keccak256(ethers.toUtf8Bytes('wrong'))), sig);
  console.log('ON-CHAIN wrong-message result (should be false):', bad);
} catch (e) {
  console.log('on-chain call failed:', e.message.slice(0, 200));
}
