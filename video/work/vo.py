import asyncio, edge_tts, os

# segments: (filename, text) — timed to the visual structure
segs = [
 ("01_hook", "Every token launch needs vesting. And every vesting contract on chain today is a billboard. Who gets what, how much, when. Your cap table, your salaries, your investor unlocks — public, forever."),
 ("02_problem", "And it gets worse. Those claims are secured by ECDSA keys — cryptography with a public expiry date. A vesting schedule is a four year promise. Quantum computers don't care about your promise."),
 ("03_intro", "CloakVest is confidential vesting on BNB Chain. Amounts are encrypted with Zama's fully homomorphic encryption — the chain stores ciphertexts. And beneficiaries claim with M L D S A, the NIST post-quantum signature standard, verified on chain. Verify what matters. Reveal only what is necessary."),
 ("04_demo_company", "Here is the company. The beneficiary generates a post-quantum key in their browser — it never leaves the device. The company vests forty two thousand tokens to the hash of that key. Watch: the amount is encrypted in the browser before it ever leaves. On chain, there is no amount, no beneficiary address. Just a ciphertext, and a hash."),
 ("05_demo_claim", "Time passes, the allocation vests. The beneficiary signs the claim digest with M L D S A sixty five — over three thousand bytes of post-quantum math, created in the browser, verified inside the contract on B S C testnet. Nine and a half million gas of Solidity verification, today. When B S C's Hooke fork activates the M L D S A precompile, the same verification costs nine thousand gas. Our verifier is already pluggable for that swap."),
 ("06_demo_audit_close", "And compliance? The company grants selective disclosure on exactly one allocation. The auditor decrypts that amount — nothing else. The books stay private. The proof stays public. CloakVest — confidential vesting that outlives the cryptography of today. Built on BNB Chain. Powered by the Zama Protocol."),
]

async def main():
    for name, text in segs:
        out = f"{name}.mp3"
        tts = edge_tts.Communicate(text, voice="en-US-GuyNeural", rate="+4%")
        await tts.save(out)
        print(name, os.path.getsize(out))

asyncio.run(main())
