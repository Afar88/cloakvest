import asyncio, edge_tts, os

segs = [
 ("01_hook", "Every token launch needs vesting. And every vesting contract on chain today is a billboard. Who gets what, how much, when. Your cap table, your salaries, your investor unlocks — public, forever."),
 ("02_problem", "And it gets worse. Every vesting contract live today is secured by ECDSA keys — cryptography with a public expiry date. A vesting schedule is a four year promise. Whoever can forge a signature owns the promise — the claim, the cancellation, the audit. Quantum computers don't care about your promise."),
 ("03_intro", "CloakVest is confidential vesting on BNB Chain — quantum proof end to end. Amounts are encrypted with Zama's fully homomorphic encryption. And no privileged action anywhere in the vault is authorized by ECDSA. Claims, cancellations, audit grants — all of them require M L D S A, the NIST post-quantum signature standard, verified on chain. Verify what matters. Reveal only what is necessary."),
 ("04_demo_company", "Here is the company. A post-quantum identity is generated in the browser — it never leaves the device. The company vests fifty thousand tokens, and the transaction registers the company's own post-quantum key in the same breath. Watch: the amount is encrypted in the browser before it ever leaves. On chain, there is no amount, no beneficiary address. Just a ciphertext, and two hashes."),
 ("05_demo_claim", "Time passes, the allocation vests. The beneficiary signs the claim digest with M L D S A sixty five — over three thousand bytes of post-quantum math, created in the browser, verified inside the contract on B S C testnet. And the same verification already runs through the Hooke precompile — nine thousand gas, live since the fork activated."),
 ("06_demo_audit_close", "And the employer side is just as quantum proof. The audit grant is signed with the company's M L D S A key — the auditor decrypts that one allocation, nothing else. Cancellations work the same way: signed, verified on chain, unforgeable. The books stay private. The proof stays public. CloakVest — confidential vesting that outlives the cryptography of today. Built on BNB Chain. Powered by the Zama Protocol."),
]

async def main():
    for name, text in segs:
        out = f"{name}.mp3"
        tts = edge_tts.Communicate(text, voice="en-US-GuyNeural", rate="+4%")
        await tts.save(out)
        print(name, os.path.getsize(out))

asyncio.run(main())
