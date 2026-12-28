import React, { useState } from 'react'
import { Video, LogIn } from 'lucide-react'
import Brand from './Brand.jsx'
import { setGrant } from './grant.js'
import { reloginIfExpired, clearSavedData, signOut } from './session.js'
import { openLog } from './diag.js'
import { parseCode } from './code.js'

export default function Landing({ go }) {
  const [view, setView] = useState('home') // home | join
  const [code, setCode] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [needInvite, setNeedInvite] = useState(false)
  const [invite, setInvite] = useState('')
  const [confirmClear, setConfirmClear] = useState(false)
  const saveInvite = (v) => {
    setInvite(v)
    try { localStorage.setItem('irisflow-invite', v.trim()) } catch { /* private mode */ }
  }
  const create = async () => {
    setBusy(true); setErr('')
    try {
      let invite = ''
      try { invite = localStorage.getItem('irisflow-invite') || '' } catch { /* private mode */ }
      const r = await fetch('/api/rooms', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code: invite }) })
      if (r.status === 401) {
        setNeedInvite(true); setBusy(false)
        setErr(invite ? 'That invite code was not accepted.' : 'Enter your invite code to start meetings.')
        return
      }
      if (!r.ok) throw new Error()
      const { room, hostGrant } = await r.json()
      setGrant(room, hostGrant)
      go(`/r/${room}`)
    } catch {
      if (await reloginIfExpired()) return
      setErr('Could not start a meeting. Try again.'); setBusy(false)
    }
  }
  const join = async (e, pasted) => {
    e?.preventDefault?.()
    const c = pasted || parseCode(code)
    if (c.length < 3) { setErr('Enter a meeting code or link.'); return }
    setBusy(true); setErr('')
    try {
      const r = await fetch(`/api/rooms/exists?room=${encodeURIComponent(c)}`)
      const { exists } = await r.json()
      if (!exists) { setErr('Meeting not found. Check the code or ask the host for the link.'); setBusy(false); return }
    } catch { /* server unreachable: let the meeting page report it */ }
    setBusy(false)
    go(`/r/${c}`)
  }
  const show = (v) => { setView(v); setErr('') }

  return (
    <div className="page">
      <header className="landing-head">
        <Brand />
        {location.protocol === 'https:' && (
          <div className="head-actions">
            {confirmClear ? <>
              <span className="head-note">Sign out and clear saved data?</span>
              <button className="btn btn-primary" onClick={clearSavedData}>Yes, clear</button>
              <button className="btn btn-link" onClick={() => setConfirmClear(false)}>Cancel</button>
            </> : <>
              <button className="btn btn-link" onClick={() => setConfirmClear(true)} title="Use this if the app is stuck or shows errors">Clear saved data</button>
              <button className="btn btn-link" onClick={openLog} title="What the app recorded, to help fix problems">Diagnostic log</button>
              <a className="btn btn-link" href="/" onClick={(e) => { e.preventDefault(); signOut() }}>Sign out</a>
            </>}
          </div>
        )}
      </header>
      <div className="center">
        {view === 'home' ? (
          <div className="home-wrap">
            <h1>What would you like to do?</h1>
            <p className="lead">Start a new meeting, or join one you've been invited to.</p>
            {needInvite && <>
              <label className="flabel" htmlFor="invite">Invite code <em>required to start a meeting</em></label>
              <input id="invite" className="field" type="password" aria-label="Invite code" placeholder="Invite code" autoComplete="off" value={invite} onChange={(e) => { saveInvite(e.target.value); setErr('') }} />
            </>}
            <div className="home-cards">
              <div className="hcard">
                <div className="tile solid"><Video size={24} /></div>
                <h2>Start a meeting</h2>
                <p>Get a meeting code and link to share with friends and family.</p>
                <button className="btn btn-primary" onClick={create} disabled={busy}>{busy ? 'Starting…' : 'Start a meeting'}</button>
              </div>
              <div className="hcard">
                <div className="tile line"><LogIn size={24} /></div>
                <h2>Join a meeting</h2>
                <p>Have a code or link? Enter it to ask to join.</p>
                <button className="btn btn-secondary" onClick={() => show('join')} disabled={busy}>Join a meeting</button>
              </div>
            </div>
            {err && <div className="error" role="alert">{err}</div>}
          </div>
        ) : (
          <form className="narrow" onSubmit={join} noValidate>
            <h1>Join a meeting</h1>
            <p className="lead">Paste the meeting link or type the code the host gave you.</p>
            <label className="flabel" htmlFor="code">Meeting code or link</label>
            <input id="code" className={`field${err ? ' bad' : ''}`} placeholder="abc-defg-hij" autoComplete="off" autoFocus value={code} onChange={(e) => { setCode(e.target.value); setErr('') }}
              onPaste={(e) => {
                // A pasted link or message: pull out the code and carry on, no clean-up needed.
                const c = parseCode(e.clipboardData?.getData('text'))
                if (/^[a-z0-9]{2,}(-[a-z0-9]{2,})+$/.test(c)) { e.preventDefault(); setCode(c); join(null, c) }
              }} />
            {err && <div className="error" role="alert">{err}</div>}
            <div className="acts">
              <button className="btn btn-primary" disabled={busy}>{busy ? 'Checking…' : 'Continue'}</button>
              <button type="button" className="btn btn-link" onClick={() => show('home')}>Back</button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
