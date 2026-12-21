import { createRoot } from 'react-dom/client'
import './index.css'

const css = `
.land { max-width: 920px; margin: 0 auto; padding: 0 22px 90px; }
.nav { display: flex; justify-content: space-between; align-items: center; padding: 26px 0; }
.logo { font-weight: 800; font-size: 21px; letter-spacing: -0.5px; }
.logo span { color: var(--accent); }
.cta-btn { display: inline-block; padding: 13px 26px; background: var(--accent); color: #161300; border-radius: 10px; font-weight: 700; text-decoration: none; font-size: 15px; }
.hero { padding: 90px 0 70px; text-align: center; }
.hero .kicker { color: var(--teal); font-size: 13px; letter-spacing: 2.5px; text-transform: uppercase; font-weight: 700; }
.hero h1 { font-size: 52px; line-height: 1.08; letter-spacing: -1.5px; margin: 18px 0 20px; }
.hero h1 em { font-style: normal; color: var(--accent); }
.hero p { color: var(--muted); font-size: 17px; max-width: 620px; margin: 0 auto 34px; line-height: 1.65; }
.quote { border-left: 3px solid var(--accent); padding: 6px 0 6px 22px; margin: 60px auto; max-width: 640px; text-align: left; color: var(--text); font-size: 19px; line-height: 1.55; }
.quote small { display: block; color: var(--muted); font-size: 12.5px; margin-top: 10px; }
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 16px; margin: 40px 0; }
.g { background: var(--surface); border: 1px solid var(--border); border-radius: 14px; padding: 24px; }
.g h3 { font-size: 16px; margin-bottom: 10px; }
.g p { color: var(--muted); font-size: 13.5px; line-height: 1.6; }
.g .ic { font-size: 22px; margin-bottom: 12px; }
.h2 { font-size: 30px; letter-spacing: -0.8px; margin: 70px 0 8px; text-align: center; }
.sub2 { color: var(--muted); text-align: center; max-width: 560px; margin: 0 auto 30px; font-size: 15px; line-height: 1.6; }
.steps { margin: 26px auto; max-width: 640px; }
.step { display: flex; gap: 18px; padding: 20px 0; border-bottom: 1px solid var(--border); }
.step .n { width: 34px; height: 34px; border-radius: 50%; background: var(--surface2); border: 1px solid var(--accent-dim); color: var(--accent); display: flex; align-items: center; justify-content: center; font-weight: 800; flex-shrink: 0; font-size: 14px; }
.step h4 { font-size: 15px; margin-bottom: 5px; }
.step p { color: var(--muted); font-size: 13.5px; line-height: 1.55; }
.versus { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin: 30px 0; }
.vcol { border-radius: 14px; padding: 24px; }
.vcol.bad { background: #1c1215; border: 1px solid #46262c; }
.vcol.good { background: #101c1a; border: 1px solid #1d4a3f; }
.vcol h4 { margin-bottom: 14px; font-size: 15px; }
.vcol li { font-size: 13px; color: var(--muted); margin: 9px 0 9px 16px; line-height: 1.5; }
.vcol.good li { color: #a7d7c9; }
.endcard { text-align: center; padding: 70px 0 20px; }
.endcard h2 { font-size: 34px; letter-spacing: -1px; margin-bottom: 24px; }
@media (max-width: 640px) { .hero h1 { font-size: 34px; } .versus { grid-template-columns: 1fr; } }
`

function Landing() {
  return <>
    <style>{css}</style>
    <div className="land">
      <div className="nav">
        <div className="logo">Cloak<span>Vest</span></div>
        <a className="cta-btn" href="/app.html">Open app</a>
      </div>
      <div className="hero">
        <div className="kicker">Confidential vesting · quantum-proof claims</div>
        <h1>You wouldn't publish your payroll<br />to prove you <em>paid it.</em></h1>
        <p>CloakVest is token vesting where amounts stay encrypted on-chain, beneficiaries claim with post-quantum signatures, and auditors see exactly what you choose — nothing more.</p>
        <a className="cta-btn" href="/app.html">Try the live demo</a>
        <p style={{marginTop: 12, fontSize: 13, color: "var(--muted)"}}>No wallet setup needed — the demo uses a shared, pre-funded testnet wallet. Generate a post-quantum key, create an encrypted allocation, claim it, decrypt it as an auditor — all in a minute.</p>
      </div>
      <div className="quote">
        “Verify what matters. Reveal only what is necessary.”
        <small>— BNB Chain privacy whitepaper, the principle this product is built on</small>
      </div>
      <div className="grid">
        <div className="g"><div className="ic"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#f0b90b" stroke-width="2"><rect x="4" y="10" width="16" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg></div><h3>Encrypted allocations</h3><p>Vesting amounts are encrypted in the browser and stored as Zama FHE ciphertexts. Cap tables, salaries and investor unlocks never touch the public ledger in plaintext.</p></div>
        <div className="g"><div className="ic"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#2dd4bf" stroke-width="1.6"><circle cx="12" cy="12" r="1.6" fill="#2dd4bf"/><ellipse cx="12" cy="12" rx="10" ry="4.2"/><ellipse cx="12" cy="12" rx="10" ry="4.2" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="4.2" transform="rotate(120 12 12)"/></svg></div><h3>Quantum-proof claims</h3><p>Beneficiaries claim with ML-DSA-65 — the NIST post-quantum signature standard — verified on-chain. Authorization that survives the decades vesting is meant to span.</p></div>
        <div className="g"><div className="ic"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#8fa3bd" stroke-width="2"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg></div><h3>Selective disclosure</h3><p>Need to prove a payment to an auditor? Grant decryption on exactly that allocation. The rest of the book stays closed. Compliance without exposure.</p></div>
      </div>
      <h2 className="h2">Why quantum, why now</h2>
      <div className="sub2">Every vesting contract live today is secured by ECDSA keys. A vesting schedule is a 4-year promise — and the cryptography protecting it has a public expiry date. This is no longer theoretical: on <strong style={{color: 'var(--text)'}}>December 21, 2026</strong>, BNB Chain shipped the Hooke hard fork (BEP-736) with native post-quantum signature verification — the first major chain to do it. CloakVest verified a real ML-DSA-65 signature through the live precompile within hours of the fork.</div>
      <div className="versus">
        <div className="vcol bad"><h4>Vesting today</h4><li>Amounts public — competitors read your payroll</li><li>Claims secured by ECDSA — broken by quantum computers</li><li>Auditors see everything, or nothing</li></div>
        <div className="vcol good"><h4>CloakVest</h4><li>Amounts are FHE ciphertexts — verifiable, invisible</li><li>ML-DSA claims verified on-chain — and natively by BSC's Hooke precompile, live since Dec 21 2026</li><li>Per-allocation auditor grants through the Zama ACL</li></div>
      </div>
      <h2 className="h2">How it works</h2>
      <div className="steps">
        <div className="step"><div className="n">1</div><div><h4>Company creates an allocation</h4><p>Amount encrypted in-browser with the Zama relayer. The chain sees a ciphertext, an unlock date, and the hash of the beneficiary's post-quantum key — not even their wallet address.</p></div></div>
        <div className="step"><div className="n">2</div><div><h4>Time passes, allocation vests</h4><p>Nobody can see how much, for whom, or when it moves. The beneficiary generates their ML-DSA key in their own browser — it never leaves the device.</p></div></div>
        <div className="step"><div className="n">3</div><div><h4>Beneficiary claims with a quantum-proof signature</h4><p>The claim is a ML-DSA-65 signature over the claim digest, verified by the contract on-chain. Tokens move as ciphertexts — end to end, nothing is ever public but the math.</p></div></div>
      </div>
      <h2 className="h2">Proof, not promises</h2>
      <div className="sub2">Everything below is a real transaction on BSC testnet — click through and verify.</div>
      <div className="grid">
        <div className="g"><h3>Post-quantum claim, on-chain</h3><p>A beneficiary claimed a live allocation with an ML-DSA-65 signature verified by the contract — <a href="https://testnet.bscscan.com/tx/0xe71269cf5d329244d8e608b4ca8999ae62137d80357b6c43171628fe7d302e3f" target="_blank" rel="noreferrer" style={{color: 'var(--accent)'}}>9.46M gas in Solidity</a>. The Hooke precompile does the same verification for <strong>9,000 gas — roughly 1,000x cheaper</strong>.</p></div>
        <div className="g"><h3>Hooke precompile, verified by us</h3><p>Hours after the fork activated, we signed a real digest with ML-DSA-65 and the precompile at <code style={{fontSize: 12}}>0x71</code> returned 1 — wrong messages and truncated inputs return 0, exactly per BEP-736. Reproduce: <code style={{fontSize: 12}}>node scripts/hooke_verify.mjs</code> in the repo.</p></div>
        <div className="g"><h3>Encrypted end to end</h3><p>Allocation creation with browser-side encryption — <a href="https://testnet.bscscan.com/tx/0x1a14b1155821847041ce538201c7afbc2e6b2f02366745543394c4ae18042904" target="_blank" rel="noreferrer" style={{color: 'var(--accent)'}}>tx</a> — and a browser-driven post-quantum claim — <a href="https://testnet.bscscan.com/tx/0x1bc2269f3f9e169997c55b1a04157c429a3fc2b01b8e4c5f6ea08d68de3fce92" target="_blank" rel="noreferrer" style={{color: 'var(--accent)'}}>tx</a>. Amounts never touch the chain in plaintext.</p></div>
      </div>
      <div className="endcard">
        <h2>The books stay private.<br />The proof stays public.</h2>
        <a className="cta-btn" href="/app.html">Open the app</a>
      </div>
    </div>
  </>
}

createRoot(document.getElementById('root')!).render(<Landing />)
