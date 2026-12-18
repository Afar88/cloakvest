# CloakVest video pitch script (~2:30 target)
# Format: [VISUAL] / VO line

## 1. Hook (0:00–0:20)
[VISUAL: dark card — "You wouldn't publish your payroll to prove you paid it."]
VO: Every token launch needs vesting. And every vesting contract on-chain today is a billboard: who gets what, how much, when. Your cap table, your salaries, your investor unlocks — public, forever.

## 2. Problem deepens (0:20–0:40)
[VISUAL: bscscan-style rows of public vesting txs / "Vesting today" column]
VO: And it gets worse. Those claims are secured by ECDSA keys — cryptography with a public expiry date. A vesting schedule is a four-year promise. Quantum computers don't care about your promise.

## 3. Introduce CloakVest (0:40–1:00)
[VISUAL: landing hero, scroll the three cards]
VO: CloakVest is confidential vesting on BNB Chain. Amounts are encrypted with Zama's fully homomorphic encryption — the chain stores ciphertexts. And beneficiaries claim with ML-DSA, the NIST post-quantum signature standard, verified on-chain. Verify what matters. Reveal only what is necessary.

## 4. Demo — company (1:00–1:35)
[VISUAL: app — generate PQ key, create allocation, success + bscscan link]
VO: Here's the company. The beneficiary generates a post-quantum key in their browser — it never leaves the device. The company vests forty-two thousand tokens to the hash of that key. Watch: the amount is encrypted in the browser before it ever leaves. On-chain, there is no amount, no beneficiary address. Just a ciphertext and a hash.

## 5. Demo — claim (1:35–2:05)
[VISUAL: beneficiary tab — claim button, signing, success]
VO: Time passes, the allocation vests. The beneficiary signs the claim digest with ML-DSA-65 — three thousand three hundred bytes of post-quantum math, created in the browser, verified inside the contract on BSC testnet. Nine and a half million gas of Solidity verification — today. When BSC's Hooke fork activates the ML-DSA precompile, the same verification costs nine thousand gas. Our verifier is already pluggable for that swap.

## 6. Demo — auditor + close (2:05–2:30)
[VISUAL: grant audit → auditor tab decrypts number → closing card]
VO: And compliance? The company grants selective disclosure on exactly one allocation. The auditor decrypts that amount — nothing else. The books stay private. The proof stays public. CloakVest — confidential vesting that outlives the cryptography of today. Built on BNB Chain, powered by the Zama Protocol.
