# CloakVest

**Confidential vesting with quantum-proof claims — built on BNB Chain.**

> Verify what matters. Reveal only what is necessary. — BNB Chain privacy whitepaper

CloakVest is a vesting vault where allocation amounts are encrypted on-chain with Zama FHE, beneficiaries claim with post-quantum ML-DSA-65 signatures verified on-chain, and companies can grant auditors selective, per-allocation decryption.

## Why

- Every vesting contract live today is secured by ECDSA keys — cryptography with a public expiry date. Vesting is a multi-year promise; its authorization must outlive today's elliptic curves.
- Public vesting leaks cap tables, salaries, and investor unlocks to competitors. Confidential vesting keeps the books private while the math stays verifiable on-chain.
- Claims are verified with ML-DSA-65, the NIST post-quantum signature standard — today via a Solidity verifier (passes NIST ACVP vectors), and after the **Hooke hard fork** (BSC testnet Dec 21 2026, BEP-736) through the native precompile at `0x71` via a pluggable adapter — cutting verification cost ~1000x.

## Architecture

```
Company ──encrypt amount (Zama relayer SDK)──▶ createAllocation(handle, proof, pqKeyHash, unlockTime)
                                                    │  chain stores: FHE ciphertext + hash of beneficiary's ML-DSA key
                                                    │  (wallet address never revealed until claim)
Time passes ──▶ unlockTime reached
Beneficiary ──signs claimDigest with ML-DSA-65 (in-browser, key never leaves device)──▶ claim(id, publicKey, signature)
                                                    │  contract: keccak256(publicKey) == pqKeyHash
                                                    │  MLDSAVerifier.verify(ML_DSA_65, pk, digest, sig) on-chain
                                                    └─▶ confidential token released as ciphertext — end-to-end private
Auditor ◀── grantAudit(id, auditor) — company-only, per-allocation Zama ACL decryption grant
```

## Stack

- **Contracts**: Solidity ^0.8.24, Foundry, `@fhevm/solidity` 0.14.9 (BSC testnet chain 97 supported), `skalenetwork/mldsa-solidity` (NIST-verified ML-DSA-44/65/87 verifier)
- **Web**: Vite + React + TypeScript, `@zama-fhe/sdk` v3 (encrypt/decrypt via BSC testnet relayer), `@noble/post-quantum` (in-browser ML-DSA-65 keygen/sign)
- **Network**: BSC testnet (chainId 97), legacy tx type

## Repo layout

```
src/CloakVest.sol              vesting vault — encrypted allocations, PQ claims, auditor grants
src/MockConfidentialToken.sol  demo confidential token (cVEST) standing in for cUSDC
script/Deploy.s.sol            deploys MLDSA factory/verifier, token, vesting vault
scripts/deploy-all.sh          one-shot: deploy → wire webapp → push
web/                           landing (index) + app (/app.html) — separate pages
```

## Claims are bind-once, verify-anywhere

The claim digest is `keccak256(abi.encode(chainid, vault, allocationId, claimant))` — the signature is bound to one allocation, one claimant, one chain, one vault. No replay, no malleability.

## License

MIT
