# CloakVest

**Confidential vesting, quantum-proof end-to-end — built on BNB Chain.**

> Verify what matters. Reveal only what is necessary. — BNB Chain privacy whitepaper

## For judges — try it in 60 seconds

**Live app: https://cloakvest.vercel.app** (landing) · **https://cloakvest.vercel.app/app.html** (the app)

No wallet, no signup, no setup: the demo uses a shared testnet-only wallet, pre-funded with testnet gas — just click through. Suggested path:

1. **Generate post-quantum key** — one click, ML-DSA-65 keypair created in your browser (never leaves the device)
2. **Company tab** — paste your key hash ("use my browser's PQ key"), pick an amount, set **0 days** for instant unlock, create the allocation. The amount is encrypted in your browser via the Zama relayer before it ever leaves — the chain stores only a ciphertext. Your own PQ key hash is registered as the company key: from this moment, cancelling the allocation or granting audit on it requires your ML-DSA signature — ECDSA cannot authorize either.
3. **Beneficiary tab** — your allocation is open. **Claim with post-quantum signature** — the ML-DSA-65 signature is verified inside the contract on-chain.
4. **Company tab → Grant selective disclosure** on your allocation id (leave the address empty to grant yourself) — the grant itself is ML-DSA-signed — then **Auditor tab → Decrypt granted amount**: watch the ciphertext become a number only because you were explicitly granted access.

Live contracts on BSC testnet (chainId 97):

| Contract | Address |
| --- | --- |
| CloakVest | [`0x14EAd2CDBD266C86113f8933b4527675BD9D3778`](https://testnet.bscscan.com/address/0x14EAd2CDBD266C86113f8933b4527675BD9D3778) |
| Confidential token (mock) | [`0x9C9AcDc2d49dC7F5F1272670167A3A7F560750E9`](https://testnet.bscscan.com/address/0x9C9AcDc2d49dC7F5F1272670167A3A7F560750E9) |
| ML-DSA verifier | [`0x2B887367Ec57Ec6c7e316d93299e98B8661ba89d`](https://testnet.bscscan.com/address/0x2B887367Ec57Ec6c7e316d93299e98B8661ba89d) |

Proof transactions — all on the live contracts above, reproducible with `node scripts/pq_employer_proof.mjs`:

| Proof | Transaction |
| --- | --- |
| Encrypted allocation created, company PQ key registered | [`0x1de49283…`](https://testnet.bscscan.com/tx/0x1de492832317ceaf14aaf5d487e3f89f41a805f20f9670a74ad46200063d1fd3) |
| **Audit grant authorized by a real ML-DSA-65 signature** — selective disclosure that no ECDSA forgery can fake | [`0xe60f9aaf…`](https://testnet.bscscan.com/tx/0xe60f9aaf1df2a778dc9c1edf02ce9cdb7b28c7c8fe15f5348398d6cfd36e3134) |
| **Cancellation authorized by a real ML-DSA-65 signature** — the employer action a quantum adversary most wants to forge | [`0x7b82eb17…`](https://testnet.bscscan.com/tx/0x7b82eb17c502412caa21c6b189727271838492734146e3f9a4346d9e127b324a) |
| Post-quantum beneficiary claim verified on-chain (first deployment — same claim path, unchanged in the upgrade) | [`0xe71269cf…`](https://testnet.bscscan.com/tx/0xe71269cf5d329244d8e608b4ca8999ae62137d80357b6c43171628fe7d302e3f) |
| Hooke precompile `0x71` returning correct verdicts for live ML-DSA-65 signatures | `node scripts/hooke_verify.mjs` — read-only, reproducible |

---

CloakVest is a vesting vault where allocation amounts are encrypted on-chain with Zama FHE and **every privileged action** — beneficiary claims, company cancellations, audit grants — is authorized by post-quantum ML-DSA-65 signatures verified on-chain, and companies can grant auditors selective, per-allocation decryption.

## Why

- Every vesting contract live today is secured by ECDSA keys — cryptography with a public expiry date. Vesting is a multi-year promise; its authorization must not depend on cryptography that expires before it does. In CloakVest, `msg.sender` is only a relayer: no privileged action anywhere in the vault is authorized by ECDSA. (The one thing no EVM project can escape is the chain's own account layer — block production and gas payment stay ECDSA until BNB Chain itself upgrades; everything the vault controls is post-quantum.) Its authorization must outlive today's elliptic curves. **This stopped being theoretical on December 21, 2026**: BNB Chain activated the Hooke hard fork (BEP-736) — the first major chain with native post-quantum signature verification — and we verified a real ML-DSA-65 signature through the live precompile within hours (`scripts/hooke_verify.mjs`). Attackers recording today's keys and transactions don't need quantum computers to exist yet — they just need them to arrive before the vesting ends.
- Public vesting leaks cap tables, salaries, and investor unlocks to competitors. Confidential vesting keeps the books private while the math stays verifiable on-chain.
- Claims are verified with ML-DSA-65, the NIST post-quantum signature standard — today via a Solidity verifier (passes NIST ACVP vectors), and natively through the **Hooke hard fork** precompile at `0x71` (BEP-736) via a pluggable adapter — cutting verification cost ~1000x. **Hooke went live on BSC testnet on 2026-12-21 and the precompile path is verified**: `node scripts/hooke_verify.mjs` signs a real digest with ML-DSA-65 and the live precompile returns `1` for the valid signature and `0` for a wrong message or truncated input, exactly per the BEP-736 spec.

## Architecture

```
Company ──encrypt amount (Zama relayer SDK)──▶ createAllocation(handle, proof, pqKeyHash, companyPqKeyHash, unlockTime)
                                                    │  chain stores: FHE ciphertext + hash of beneficiary's ML-DSA key
                                                    │  (wallet address never revealed until claim)
Time passes ──▶ unlockTime reached
Beneficiary ──signs claimDigest with ML-DSA-65 (in-browser, key never leaves device)──▶ claim(id, publicKey, signature)
                                                    │  contract: keccak256(publicKey) == pqKeyHash
                                                    │  MLDSAVerifier.verify(ML_DSA_65, pk, digest, sig) on-chain
                                                    └─▶ confidential token released as ciphertext — end-to-end private
Auditor ◀── grantAudit(id, auditor, pubkey, sig) — ML-DSA-signed per-allocation Zama ACL decryption grant
Cancel ✕ ── cancel(id, pubkey, sig) — ML-DSA-signed; a broken ECDSA key cannot forge cancellation
```

## Stack

- **Contracts**: Solidity ^0.8.24, Foundry, `@fhevm/solidity` 0.14.9 (BSC testnet chain 97 supported), `skalenetwork/mldsa-solidity` (NIST-verified ML-DSA-44/65/87 verifier)
- **Web**: Vite + React + TypeScript, `@zama-fhe/sdk` v3 (encrypt/decrypt via BSC testnet relayer), `@noble/post-quantum` (in-browser ML-DSA-65 keygen/sign)
- **Network**: BSC testnet (chainId 97), legacy tx type

## Repo layout

```
src/CloakVest.sol              vesting vault — encrypted allocations, PQ claims, auditor grants
src/MockConfidentialToken.sol  demo confidential token (cVEST) standing in for cUSDC
test/CloakVest.t.sol           16 forge tests — claims, PQ-authorized cancel/audit, digest binding, stranger-relay
script/Deploy.s.sol            deploys MLDSA factory/verifier, token, vesting vault
scripts/deploy-all.sh          one-shot: deploy → wire webapp → push
scripts/hooke_verify.mjs       live ML-DSA-65 verification through the Hooke precompile (0x71)
web/                           landing (index) + app (/app.html) — separate pages
```

Run the tests with `forge test` — they exercise the vault's claim/cancel/audit logic against
mocks for the FHE coprocessor and verifier; the encrypted-input path itself is proven against
the live coprocessor in the testnet transactions above.

## Claims are bind-once, verify-anywhere

The claim digest is `keccak256(abi.encode(chainid, vault, allocationId, claimant))` — the signature is bound to one allocation, one claimant, one chain, one vault. No replay, no malleability.

## License

MIT
