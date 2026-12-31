<div align="center">

<img src="web/public/favicon.svg" width="128" alt="CloakVest logo">

# CloakVest

**Confidential vesting, quantum-proof end-to-end — built on BNB Chain.**

*Verify what matters. Reveal only what is necessary. — BNB Chain privacy whitepaper*

</div>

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
| CloakVest | [`0x1AB8148aA5892E6f0c0D9D2F7fE4e9711B687FC7`](https://testnet.bscscan.com/address/0x1AB8148aA5892E6f0c0D9D2F7fE4e9711B687FC7) |
| Confidential token (mock) | [`0x1Ad412c888ABBCf34aAfed298473558c58f4Ce22`](https://testnet.bscscan.com/address/0x1Ad412c888ABBCf34aAfed298473558c58f4Ce22) |
| ML-DSA verifier — `HookeMLDSAVerifier`, backed by the BEP-736 precompile | [`0x8A2165A291Fc83c7C2f64E5726Abd8075A3547E0`](https://testnet.bscscan.com/address/0x8A2165A291Fc83c7C2f64E5726Abd8075A3547E0) |

Proof transactions — all on the live contracts above, reproducible with `node scripts/pq_full_proof.mjs`. Every verification runs through the Hooke precompile inside the vault — compare the gas with the ~9.3M the same actions cost under the Solidity verifier on the previous deployment:

| Proof | Gas | Transaction |
| --- | ---: | --- |
| Vault funded with encrypted cVEST (public demo mint — balances are ciphertexts) | 307,140 | [`0x310bf651…`](https://testnet.bscscan.com/tx/0x310bf651327ea6ba6c3987e40305144d9e3682399bdcd9cc158938afcd232fef) |
| Encrypted allocation created, company PQ key registered | 422,699 | [`0x448e3395…`](https://testnet.bscscan.com/tx/0x448e339525d73f42a8b645c6e1e7a928d2216cffd7fd8fffad3a7cf35d0db220) |
| **Beneficiary claim — real ML-DSA-65 signature verified on-chain by the Hooke precompile**, tokens moved as ciphertext | **330,931** | [`0x09d4e72f…`](https://testnet.bscscan.com/tx/0x09d4e72fa5e380acb3935d6f2ff5d82edf1802fc1e97da9d85551a5fb2299ad7) |
| **Audit grant authorized by a real ML-DSA-65 signature, precompile-verified** (was 9,294,851 gas under the Solidity verifier — a 40x cut) | **233,380** | [`0xc72beeb4…`](https://testnet.bscscan.com/tx/0xc72beeb485a9e153456b0913b533fbaf942ca21271b61979f4d1936bab8dfe80) |
| **Cancellation authorized by a real ML-DSA-65 signature, precompile-verified** (was 9,262,107 gas — a 40x cut) | **232,700** | [`0xeeeedeeb…`](https://testnet.bscscan.com/tx/0xeeeedeeb62bb0cafe4d054d8c17dc470b8dee8dc4565f93d503f718061b5c8b7) |
| Hooke precompile `0x71` returning correct verdicts for live ML-DSA-65 signatures | — | `node scripts/hooke_verify.mjs` — read-only, reproducible |

---

CloakVest is a vesting vault where allocation amounts are encrypted on-chain with Zama FHE and **every privileged action** — beneficiary claims, company cancellations, audit grants — is authorized by post-quantum ML-DSA-65 signatures verified on-chain, and companies can grant auditors selective, per-allocation decryption.

## Why

- Every vesting contract live today is secured by ECDSA keys — cryptography with a public expiry date. Vesting is a multi-year promise; its authorization must not depend on cryptography that expires before it does. In CloakVest, `msg.sender` is only a relayer: no privileged action anywhere in the vault is authorized by ECDSA. (The one thing no EVM project can escape is the chain's own account layer — block production and gas payment stay ECDSA until BNB Chain itself upgrades; everything the vault controls is post-quantum.) Its authorization must outlive today's elliptic curves. **This stopped being theoretical on December 21, 2026**: BNB Chain activated the Hooke hard fork (BEP-736) — the first major chain with native post-quantum signature verification — and we verified a real ML-DSA-65 signature through the live precompile within hours (`scripts/hooke_verify.mjs`). Attackers recording today's keys and transactions don't need quantum computers to exist yet — they just need them to arrive before the vesting ends.
- Public vesting leaks cap tables, salaries, and investor unlocks to competitors. Confidential vesting keeps the books private while the math stays verifiable on-chain.
- Claims, cancellations and audit grants are verified with ML-DSA-65, the NIST post-quantum signature standard — **live through the Hooke hard-fork precompile at `0x71` (BEP-736)**: the deployed vault's verifier is `HookeMLDSAVerifier`, an adapter that forwards verification to the native precompile. The proof transactions above show what that buys: an ML-DSA-verified privileged action costs ~233k gas end-to-end — calldata-heavy signature bytes included — where the pure-Solidity verifier needed 9.3 million. Hooke went live on BSC testnet on 2026-12-21; within hours we verified a real signature through the precompile (`scripts/hooke_verify.mjs` — returns `1` for valid, `0` for wrong message or truncated input, exactly per the BEP-736 spec), and a day later the vault itself verifies nothing else.

## Architecture

```
Company ──encrypt amount (Zama relayer SDK)──▶ createAllocation(handle, proof, pqKeyHash, companyPqKeyHash, unlockTime)
                                                    │  chain stores: FHE ciphertext + hash of beneficiary's ML-DSA key
                                                    │  (wallet address never revealed until claim)
Time passes ──▶ unlockTime reached
Beneficiary ──signs claimDigest with ML-DSA-65 (in-browser, key never leaves device)──▶ claim(id, publicKey, signature)
                                                    │  contract: keccak256(publicKey) == pqKeyHash
                                                    │  HookeMLDSAVerifier.verify → native precompile 0x71 — 9,000 gas fixed cost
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

## Run it yourself

1. **No install — the live demo**: https://cloakvest.vercel.app/app.html — the 60-second judge path at the top of this README.
2. **Contract tests** (needs [Foundry](https://getfoundry.sh)):

   ```bash
   git clone https://github.com/Afar88/cloakvest && cd cloakvest
   forge test          # 16 tests — claims, PQ-authorized cancel/audit, digest binding, stranger-relay
   ```

   The tests exercise the vault logic against mocks for the FHE coprocessor and verifier; the
   encrypted-input path itself is proven against the live coprocessor in the testnet transactions above.
3. **Verify a real ML-DSA-65 signature through the live Hooke precompile** — read-only, no keys needed:

   ```bash
   node scripts/hooke_verify.mjs   # returns 1 for a valid signature, 0 for a wrong message — per BEP-736
   ```

4. **Reproduce every proof transaction in the table above**:

   ```bash
   node scripts/pq_full_proof.mjs  # end-to-end against the deployed testnet contracts
   ```

5. **Web app locally**:

   ```bash
   cd web && npm ci && npm run dev
   ```

## Claims are bind-once, verify-anywhere

The claim digest is `keccak256(abi.encode(chainid, vault, allocationId, claimant))` — the signature is bound to one allocation, one claimant, one chain, one vault. No replay, no malleability.

## License

MIT
