// Hooke precompile live verification: real ML-DSA-65 sig through 0x71 on BSC testnet
import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js';
import { ethers } from 'ethers';

const rpc = new ethers.JsonRpcProvider('https://data-seed-prebsc-1-s1.binance.org:8545');
const PRE = '0x0000000000000000000000000000000000000071';

const seed = ethers.getBytes(ethers.keccak256(ethers.toUtf8Bytes('cloakvest-hooke-verify-seed')));
const keys = ml_dsa65.keygen(seed);
console.log('pubkey bytes:', keys.publicKey.length, '(spec: 1952)');

const digest = ethers.getBytes(ethers.keccak256(ethers.toUtf8Bytes('hooke-live-proof-2026-12-21')));
const sig = ml_dsa65.sign(digest, keys.secretKey);
console.log('sig bytes:', sig.length, '(spec: 3309)');
console.log('local verify:', ml_dsa65.verify(sig, digest, keys.publicKey));

const input = ethers.concat([keys.publicKey, digest, sig]);
console.log('input bytes:', ethers.getBytes(input).length, '(spec: 5293)');

// positive test
const res = await rpc.call({ to: PRE, data: input });
const val = BigInt(res);
console.log('PRECOMPILE valid sig ->', val.toString(), val === 1n ? '✅ VERIFIED ON-CHAIN' : '❌');

// negative test: wrong message
const wrong = ethers.getBytes(ethers.keccak256(ethers.toUtf8Bytes('wrong message')));
const res2 = await rpc.call({ to: PRE, data: ethers.concat([keys.publicKey, wrong, sig]) });
console.log('PRECOMPILE wrong msg ->', BigInt(res2).toString(), BigInt(res2) === 0n ? '✅ correctly rejected' : '❌');

// negative test: truncated input
const res3 = await rpc.call({ to: PRE, data: ethers.concat([keys.publicKey, digest, sig]).slice(0, -20) });
console.log('PRECOMPILE truncated ->', BigInt(res3).toString(), BigInt(res3) === 0n ? '✅ correctly rejected' : '❌');

// gas measurement
const gas = await rpc.estimateGas({ to: PRE, data: input });
console.log('precompile gas estimate:', gas.toString(), '(BEP-736 fixed cost: 9000 + call overhead)');
