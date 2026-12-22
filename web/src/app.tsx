import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ethers } from 'ethers'
import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js'
import { VEST_ABI, ADDRESSES, signer } from './chain'
import './index.css'

const EXPLORER = 'https://testnet.bscscan.com/tx/'

function TxLink({ hash }: { hash: string }) {
  return <a href={EXPLORER + hash} target="_blank" rel="noreferrer">{hash.slice(0, 14)}…{hash.slice(-6)}</a>
}

const css = `
.app { max-width: 860px; margin: 0 auto; padding: 24px 20px 80px; }
.topbar { display: flex; justify-content: space-between; align-items: center; padding: 18px 0; border-bottom: 1px solid var(--border); margin-bottom: 28px; }
.logo { font-weight: 800; font-size: 20px; letter-spacing: -0.5px; }
.logo span { color: var(--accent); }
.tabs { display: flex; gap: 8px; margin-bottom: 28px; }
.tab { padding: 10px 18px; border-radius: 10px; background: var(--surface); border: 1px solid var(--border); color: var(--muted); cursor: pointer; font-weight: 600; font-size: 14px; }
.tab.active { background: var(--surface2); color: var(--accent); border-color: var(--accent-dim); }
.card { background: var(--surface); border: 1px solid var(--border); border-radius: 14px; padding: 24px; margin-bottom: 18px; }
.card h3 { margin-bottom: 6px; font-size: 17px; }
.card .sub { color: var(--muted); font-size: 13px; margin-bottom: 16px; line-height: 1.5; }
label { display: block; font-size: 12px; color: var(--muted); margin: 12px 0 6px; text-transform: uppercase; letter-spacing: 0.6px; }
input, select { width: 100%; padding: 11px 13px; background: var(--bg); border: 1px solid var(--border); border-radius: 9px; color: var(--text); font-size: 14px; font-family: inherit; }
input:focus { outline: none; border-color: var(--accent-dim); }
button.primary { margin-top: 18px; padding: 12px 22px; background: var(--accent); color: #161300; border: none; border-radius: 9px; font-weight: 700; font-size: 14px; cursor: pointer; width: 100%; }
button.primary:disabled { opacity: 0.4; cursor: default; }
button.ghost { padding: 8px 14px; background: none; border: 1px solid var(--border); color: var(--muted); border-radius: 8px; cursor: pointer; font-size: 13px; margin-top: 10px; }
.row { display: flex; gap: 12px; }
.row > div { flex: 1; }
.pill { display: inline-block; padding: 3px 10px; border-radius: 999px; font-size: 11px; font-weight: 700; }
.pill.open { background: #143524; color: #4ade80; }
.pill.locked { background: #2a2135; color: #b39ddb; }
.pill.done { background: #33291a; color: var(--accent); }
.mono { font-family: ui-monospace, monospace; font-size: 12px; word-break: break-all; }
.kv { display: flex; justify-content: space-between; padding: 7px 0; border-bottom: 1px solid #1a2438; font-size: 13px; }
.kv:last-child { border: none; }
.kv .k { color: var(--muted); }
.status { margin-top: 14px; padding: 12px 14px; border-radius: 9px; font-size: 13px; background: var(--surface2); border: 1px solid var(--border); }
.status.err { border-color: #7f2d2d; color: #ff9d9d; }
.status.ok { border-color: #1f5c3d; color: #6ee7a8; }
.alloc { border: 1px solid var(--border); border-radius: 10px; padding: 14px 16px; margin-top: 10px; }
.pqkey-box { background: var(--bg); border: 1px dashed var(--border); border-radius: 9px; padding: 12px; margin-top: 10px; }
a { color: var(--accent); }
.note { font-size: 12px; color: var(--muted); margin-top: 8px; line-height: 1.5; }
`

type PQKeys = { publicKey: Uint8Array; secretKey: Uint8Array; keyHash: string }

function usePQKeys(): [PQKeys | null, () => void] {
  const [keys, setKeys] = useState<PQKeys | null>(null)
  const gen = () => {
    const seed = ethers.getBytes(ethers.keccak256(ethers.toUtf8Bytes(crypto.getRandomValues(new Uint8Array(16)).toString())))
    const k = ml_dsa65.keygen(seed)
    const kh = ethers.keccak256(k.publicKey)
    setKeys({ publicKey: k.publicKey, secretKey: k.secretKey, keyHash: kh })
    localStorage.setItem('cloakvest_pq_seed', ethers.hexlify(seed))
  }
  useEffect(() => {
    const seedHex = localStorage.getItem('cloakvest_pq_seed')
    if (seedHex) {
      const k = ml_dsa65.keygen(ethers.getBytes(seedHex))
      setKeys({ publicKey: k.publicKey, secretKey: k.secretKey, keyHash: ethers.keccak256(k.publicKey) })
    }
  }, [])
  return [keys, gen]
}

function hex(u8: Uint8Array) { return ethers.hexlify(u8) }

function Status({ s }: { s: { kind: string; text: string; tx?: string } | null }) {
  if (!s) return null
  return <div className={'status ' + (s.kind === 'err' ? 'err' : s.kind === 'ok' ? 'ok' : '')}>
    {s.text}
    {s.tx && <div style={{ marginTop: 6 }}><TxLink hash={s.tx} /> ↗</div>}
  </div>
}

function WalletBar() {
  const [info, setInfo] = useState<{ addr: string; bal: string } | null>(null)
  useEffect(() => {
    ;(async () => {
      try {
        const s = await signer()
        const addr = await s.getAddress()
        const bal = await s.provider!.getBalance(addr)
        setInfo({ addr, bal: parseFloat(ethers.formatEther(bal)).toFixed(4) })
      } catch {}
    })()
  }, [])
  if (!info) return null
  return <div className="card" style={{ padding: '12px 18px', fontSize: 13 }}>
    <span style={{ color: 'var(--muted)' }}>demo wallet</span>{' '}
    <a href={`https://testnet.bscscan.com/address/${info.addr}`} target="_blank" rel="noreferrer" className="mono">{info.addr.slice(0, 8)}…{info.addr.slice(-6)}</a>
    {' '}<span style={{ color: 'var(--muted)' }}>·</span> {info.bal} tBNB
    <span style={{ color: 'var(--muted)', fontSize: 12 }}> — shared demo account, pre-funded with testnet gas</span>
  </div>
}

function GrantAudit({ pq }: { pq: PQKeys | null }) {
  const [id, setId] = useState('0')
  const [auditor, setAuditor] = useState('')
  const [st, setSt] = useState<any>(null)
  const [busy, setBusy] = useState(false)
  const grant = async () => {
    setBusy(true); setSt(null)
    try {
      if (!pq) throw new Error('generate your post-quantum identity first — audit grants are ML-DSA-signed')
      const s = await signer()
      const target = auditor || await s.getAddress()
      const vest = new ethers.Contract(ADDRESSES.vest, VEST_ABI, s)
      const digest = await vest.actionDigest('audit', parseInt(id), target)
      const sig = ml_dsa65.sign(ethers.getBytes(digest), pq.secretKey)
      setSt({ kind: 'info', text: 'Post-quantum signature created in-browser. Sending grant…' })
      const tx = await vest.grantAudit(parseInt(id), target, hex(pq.publicKey), hex(sig))
      await tx.wait()
      setSt({ kind: 'ok', text: `Audit granted on allocation #${id} to ${target.slice(0, 8)}… — authorized by your ML-DSA signature, not ECDSA, so even a quantum adversary cannot forge disclosure.`, tx: tx.hash })
    } catch (e: any) {
      setSt({ kind: 'err', text: e.message?.slice(0, 200) })
    }
    setBusy(false)
  }
  return <div className="card">
    <h3>Grant selective disclosure</h3>
    <div className="sub">Hand an auditor view-access to exactly one allocation — the rest of the book stays closed. The grant itself is authorized by your ML-DSA post-quantum signature: nobody can forge disclosure, even with a quantum computer. Leave the address empty to grant to your own demo wallet, then try the Auditor tab.</div>
    <label>Allocation id</label>
    <input value={id} onChange={e => setId(e.target.value)} />
    <label>Auditor wallet (empty = yourself)</label>
    <input placeholder="0x…" value={auditor} onChange={e => setAuditor(e.target.value)} />
    <button className="primary" disabled={busy} onClick={grant}>{busy ? 'Working…' : 'Grant audit access'}</button>
    <Status s={st} />
  </div>
}

function Company({ pq }: { pq: PQKeys | null }) {
  const [amount, setAmount] = useState('50000')
  const [keyHash, setKeyHash] = useState('')
  const [days, setDays] = useState('30')
  const [busy, setBusy] = useState(false)
  const [st, setSt] = useState<any>(null)

  const create = async () => {
    setBusy(true); setSt({ kind: 'info', text: 'Encrypting allocation amount with the Zama relayer…' })
    try {
      const { encryptInput } = await import('./fhe')
      const s = await signer()
      const enc: any = await encryptInput(ADDRESSES.vest, await s.getAddress(), BigInt(Math.floor(parseFloat(amount) * 1e6)))
      setSt({ kind: 'info', text: 'Amount encrypted. Sending createAllocation…' })
      const vest = new ethers.Contract(ADDRESSES.vest, VEST_ABI, s)
      const unlock = Math.floor(Date.now() / 1000) + parseInt(days) * 86400
      const tx = await vest.createAllocation(enc.encryptedValues[0], enc.inputProof, keyHash, pq!.keyHash, unlock)
      await tx.wait()
      setSt({ kind: 'ok', text: `Allocation created on-chain — the amount never existed as plaintext outside your browser.`, tx: tx.hash })
    } catch (e: any) {
      setSt({ kind: 'err', text: e.message?.slice(0, 240) })
    }
    setBusy(false)
  }

  return <div className="card">
    <h3>Create a confidential allocation</h3>
    <div className="sub">The amount is encrypted in your browser before it ever leaves — the chain stores a ciphertext. Only you, the beneficiary (after claiming), and anyone you explicitly grant audit can ever decrypt it.</div>
    <label>Amount (cVEST)</label>
    <input value={amount} onChange={e => setAmount(e.target.value)} />
    <label>Beneficiary post-quantum key hash</label>
    <input placeholder="0x…" value={keyHash} onChange={e => setKeyHash(e.target.value)} />
    {pq && <button className="ghost" onClick={() => setKeyHash(pq.keyHash)}>use my browser's PQ key</button>}
    <label>Vesting period (days until unlock)</label>
    <input value={days} onChange={e => setDays(e.target.value)} />
    <button className="primary" disabled={busy || !keyHash || !pq} onClick={create}>{busy ? 'Working…' : 'Create allocation'}</button>
    {!pq && <div className="note">Generate your post-quantum identity first — the allocation registers your company PQ key so cancellations and audit grants are quantum-proof too.</div>}
    <Status s={st} />
  </div>
}

function Beneficiary({ pq }: { pq: PQKeys | null }) {
  const [allocs, setAllocs] = useState<any[]>([])
  const [st, setSt] = useState<any>(null)
  const [busy, setBusy] = useState<number | null>(null)

  const refresh = async (keepStatus = false) => {
    if (!pq) return
    try {
      const s = await signer()
      const vest = new ethers.Contract(ADDRESSES.vest, VEST_ABI, s)
      const ids: bigint[] = await vest.allocationsOf(pq.keyHash)
      const out = []
      for (const id of ids) {
        const meta = await vest.allocationMeta(id)
        out.push({ id: Number(id), unlockTime: Number(meta[2]), claimed: meta[3], cancelled: meta[4] })
      }
      setAllocs(out)
      if (keepStatus) return
      if (!out.length) setSt({ kind: 'info', text: 'No allocations found for this PQ key yet. Ask the company to paste your key hash.' })
      else setSt(null)
    } catch (e: any) {
      setSt({ kind: 'err', text: e.message?.slice(0, 200) })
    }
  }

  useEffect(() => { if (pq) refresh() }, [pq?.keyHash])

  const claim = async (id: number) => {
    if (!pq) return
    setBusy(id); setSt(null)
    try {
      const s = await signer()
      const vest = new ethers.Contract(ADDRESSES.vest, VEST_ABI, s)
      const digest = await vest.claimDigest(id, await s.getAddress())
      const sig = ml_dsa65.sign(ethers.getBytes(digest), pq.secretKey)
      setSt({ kind: 'info', text: 'Post-quantum signature created in-browser. Sending claim…' })
      const tx = await vest.claim(id, hex(pq.publicKey), hex(sig))
      await tx.wait()
      setSt({ kind: 'ok', text: `Claimed! The ML-DSA-65 signature was verified on-chain and the allocation moved to you as encrypted tokens.`, tx: tx.hash })
      refresh(true)
    } catch (e: any) {
      setSt({ kind: 'err', text: e.message?.slice(0, 240) })
    }
    setBusy(null)
  }

  return <div className="card">
    <h3>Your allocations</h3>
    <div className="sub">Claims are authorized by your ML-DSA post-quantum signature — verified on-chain. Even a quantum computer can't forge them.</div>
    <button className="ghost" onClick={() => refresh()}>refresh</button>
    {allocs.map(a => {
      const now = Math.floor(Date.now() / 1000)
      const open = now >= a.unlockTime && !a.claimed && !a.cancelled
      return <div className="alloc" key={a.id}>
        <div className="kv"><span className="k">Allocation</span><span>#{a.id}</span></div>
        <div className="kv"><span className="k">Unlocks</span><span>{new Date(a.unlockTime * 1000).toLocaleString()}</span></div>
        <div className="kv"><span className="k">Status</span><span>
          {a.claimed ? <span className="pill done">claimed</span> : a.cancelled ? <span className="pill done">cancelled</span> : open ? <span className="pill open">open to claim</span> : <span className="pill locked">vesting</span>}
        </span></div>
        {open && <button className="primary" disabled={busy === a.id} onClick={() => claim(a.id)}>{busy === a.id ? 'Claiming…' : 'Claim with post-quantum signature'}</button>}
      </div>
    })}
    <Status s={st} />
  </div>
}

function Auditor() {
  const [id, setId] = useState('0')
  const [st, setSt] = useState<any>(null)
  const [busy, setBusy] = useState(false)
  const decrypt = async () => {
    setBusy(true); setSt(null)
    try {
      setSt({ kind: 'info', text: 'Reading the encrypted handle from chain…' })
      const s = await signer()
      const vest = new ethers.Contract(ADDRESSES.vest, VEST_ABI, s)
      const meta = await vest.allocations(parseInt(id))
      const handle = meta[0]
      setSt({ kind: 'info', text: 'Requesting user-decryption through the Zama relayer (signing the access proof)…' })
      const { decryptHandle } = await import('./fhe')
      const clear = await decryptHandle(handle, ADDRESSES.vest)
      if (clear === undefined || clear === null) throw new Error('decryption returned nothing — has the company granted audit to your wallet on this allocation?')
      const units = BigInt(clear as any)
      setSt({ kind: 'ok', text: `Decrypted allocation #${id}: ${(Number(units) / 1e6).toLocaleString()} cVEST — only wallets the company explicitly granted can ever see this.` })
    } catch (e: any) {
      const m = e.message?.slice(0, 200) || 'decryption failed'
      setSt({ kind: 'err', text: m + (m.includes('grant') ? '' : ' — (the company must grant audit to your wallet first, from the Company tab)') })
    }
    setBusy(false)
  }
  return <div className="card">
    <h3>Auditor view</h3>
    <div className="sub">A company can grant selective disclosure per allocation. With a grant, you can decrypt exactly that amount — nothing else on the platform. Verify what matters, reveal only what is necessary.</div>
    <label>Allocation id</label>
    <input value={id} onChange={e => setId(e.target.value)} />
    <button className="primary" disabled={busy} onClick={decrypt}>{busy ? 'Working…' : 'Decrypt granted amount'}</button>
    <Status s={st} />
  </div>
}

function PQPanel({ pq, gen }: { pq: PQKeys | null; gen: () => void }) {
  return <div className="card">
    <h3>Your post-quantum identity</h3>
    <div className="sub">An ML-DSA-65 key (FIPS 204 — the NIST post-quantum standard) generated in your browser. It never leaves this device. Companies vest tokens to the <em>hash</em> of this key — so even who benefits stays hidden until you claim.</div>
    {pq ? <>
      <label>Key hash (give this to the company)</label>
      <div className="pqkey-box mono">{pq.keyHash}</div>
      <button className="ghost" onClick={() => navigator.clipboard.writeText(pq.keyHash)}>copy</button>
      <button className="ghost" onClick={gen}>regenerate (old key lost)</button>
    </> : <button className="primary" onClick={gen}>Generate post-quantum key</button>}
  </div>
}

function App() {
  const [tab, setTab] = useState<'company' | 'beneficiary' | 'auditor'>('company')
  const [pq, gen] = usePQKeys()
  return <>
    <style>{css}</style>
    <div className="app">
      <div className="topbar">
        <div className="logo">Cloak<span>Vest</span></div>
        <a href="/">← landing</a>
      </div>
      <div className="tabs">
        <div className={'tab' + (tab === 'company' ? ' active' : '')} onClick={() => setTab('company')}>Company</div>
        <div className={'tab' + (tab === 'beneficiary' ? ' active' : '')} onClick={() => setTab('beneficiary')}>Beneficiary</div>
        <div className={'tab' + (tab === 'auditor' ? ' active' : '')} onClick={() => setTab('auditor')}>Auditor</div>
      </div>
      <PQPanel pq={pq} gen={gen} />
      <WalletBar />
      {tab === 'company' && <Company pq={pq} />}
      {tab === 'company' && <GrantAudit pq={pq} />}
      {tab === 'beneficiary' && <Beneficiary pq={pq} />}
      {tab === 'auditor' && <Auditor />}
      <div className="note">BSC testnet · amounts are Zama FHE ciphertexts · every privileged action — beneficiary claims, company cancellations and audit grants — verified by ML-DSA-65 post-quantum signatures on-chain · <a href="https://github.com/Afar88/cloakvest">source</a></div>
    </div>
  </>
}

createRoot(document.getElementById('root')!).render(<App />)
