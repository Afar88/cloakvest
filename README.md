# CloakVest

**Confidential vesting, quantum-proof end-to-end — built on BNB Chain.**

> Verify what matters. Reveal only what is necessary. — BNB Chain privacy whitepaper

## For judges — try it in 60 seconds

**Live app: https://cloakvest.vercel.app** (landing) · **https://cloakvest.vercel.app/app.html** (the app)

No wallet, no signup, no setup: the demo uses a shared testnet-only wallet, pre-funded with testnet gas — just click through. Suggested path:

1. **Generate post-quantum key** — one click, ML-DSA-65 keypair created in your browser (never leaves the device)
2. **Company tab** — paste your key hash ("use my browser's PQ key"), pick an amount, set **0 days** for instant unlock, create the allocation. The amount is encrypted in your browser via the Zama relayer before it ever leaves — the chain stores only a ciphertext.
3. **Beneficiary tab** — your allocation is open. **Claim with post-quantum signature** — the ML-DSA-65 signature is verified inside the contract on-chain.
4. **Company tab → Grant selective disclosure** on your allocation id (leave the address empty to grant yourself), then **Auditor tab → Decrypt granted amount** — watch the ciphertext become a number only because you were explicitly granted access.

Live contracts on BSC testnet (chainId 97):

| Contract | Address |
| --- | --- |
| CloakVest | [`0xf29e8D588b277Dbcab18C41262B2781cDbF3D816`](https://testnet.bscscan.com/address/0xf29e8D588b277Dbcab18C41262B2781cDbF3D816) |
| Confidential token (mock) | [`0xcced5fB88F58f93C362A747510075C014d277071`](https://testnet.bscscan.com/address/0xcced5fB88F58f93C362A747510075C014d277071) |
| ML-DSA verifier | [`0x388A76003a5abB2a8E6713AF6976720143a35Ae2`](https://testnet.bscscan.com/address/0x388A76003a5abB2a8E6713AF6976720143a35Ae2) |

Proof transactions: post-quantum claim verified on-chain — [`0xe71269cf…`](https://testnet.bscscan.com/tx/0xe71269cf5d329244d8e608b4ca8999ae62137d80357b6c43171628fe7d302e3f) (9.46M gas of Solidity ML-DSA verification; the Hooke precompile does it for 9,000) · encrypted allocation creation — [`0x1a14b115…`](https://testnet.bscscan.com/tx/0x1a14b1155821847041ce538201c7afbc2e6b2f02366745543394c4ae18042904) · browser-driven PQ claim — [`0x1bc2269f…`](https://testnet.bscscan.com/tx/0x1bc2269f3f9e169997c55b1a04157c429a3fc2b01b8e4c5f6ea08d68de3fce92)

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
