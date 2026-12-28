import React, { useEffect, useState } from 'react'
import { useParticipants } from '@livekit/components-react'
import { X, Mic, MicOff, UserX, Hand, Check } from 'lucide-react'
import { toast } from './ui.jsx'
import { log, openLog } from './diag.js'

const post = (path, body) => fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })

// Polls the lobby (host only). `onGrow` fires when someone new is waiting.
export function useLobby(room, grant, isHost, onGrow) {
  const [waiting, setWaiting] = useState([])
  const [lost, setLost] = useState(false) // host calls keep failing: usually the Cloudflare sign-in expired
  useEffect(() => {
    if (!isHost) return
    let on = true, fails = 0
    const tick = async () => {
      try {
        const r = await fetch(`/api/lobby?room=${room}&hostGrant=${encodeURIComponent(grant)}`, { cache: 'no-store' })
        if (!r.ok) throw new Error(String(r.status))
        const w = (await r.json()).waiting
        fails = 0
        if (on) { setLost((was) => { if (was) log('host', 'host calls working again'); return false }); setWaiting((prev) => { if (w.length > prev.length) onGrow?.(); return w }) }
      } catch { if (on && ++fails >= 3) setLost((was) => { if (!was) log('host', 'join requests stopped arriving: sign-in expired or offline'); return true }) } // retry next tick; say so after ~8 s of failures
    }
    tick()
    const t = setInterval(tick, 2500)
    return () => { on = false; clearInterval(t) }
  }, [isHost, room, grant])
  return [waiting, setWaiting, lost]
}

// Side panel: who is waiting (host only) and who is in the meeting.
export default function People({ room, grant, token, isHost, waiting, setWaiting, onClose }) {
  const participants = useParticipants()
  const [confirm, setConfirm] = useState(null) // identity awaiting remove confirmation
  const decide = async (requestId, allow) => {
    await post('/api/lobby/decide', { room, hostGrant: grant, requestId, allow })
    setWaiting((w) => w.filter((x) => x.requestId !== requestId))
  }
  const admitAll = () => waiting.forEach((w) => decide(w.requestId, true))
  // Host actions used to fail without a word (expired sign-in, person already gone). Say what happened.
  const mod = async (action, identity, who = 'them') => {
    const verb = action
    try {
      const r = await post('/api/mod', { room, hostGrant: grant, token, action, identity })
      log('host', `${verb} ${who}: ${r.status}`)
      if (r.ok) return toast(action === 'mute' ? `Muted ${who}` : action === 'unmute' ? `Unmuted ${who}` : `Removed ${who}`)
      if (r.status === 409) return toast(`${who} has no microphone to unmute`, 'error')
      if (r.status === 404) return toast(`${who} has already left`, 'error')
      if (r.status === 403) return toast(`Only the host can ${verb} people.`, 'error')
      toast(`Couldn't ${verb} ${who}. Try again.`, 'error')
    } catch {
      log('host', `${verb} ${who}: request failed (sign-in expired or offline)`)
      // A blocked redirect to the sign-in page lands here: the host's sign-in has expired.
      toast(`Couldn't ${verb} ${who}. Your sign-in may have expired. Leave and rejoin the meeting, then try again.`, 'error')
    }
  }
  const initial = (p) => (p.name || p.identity || '?').trim().charAt(0).toUpperCase()

  return (
    <aside className="panel" aria-label="People">
      <div className="panel-head"><h3>People</h3><button className="ibtn sm" onClick={onClose} aria-label="Close panel" title="Close"><X size={18} /></button></div>
      <div className="panel-body">
        {isHost && (
          <section>
            <div className="sec-head"><span>Waiting to join · {waiting.length}</span>{waiting.length > 1 && <button className="btn btn-primary sm" onClick={admitAll}>Admit all</button>}</div>
            {waiting.length === 0 && <p className="muted small">No one is waiting.</p>}
            {waiting.map((w) => (
              <div className="person waiting" key={w.requestId}>
                <span className="avatar">{w.name.charAt(0).toUpperCase()}</span>
                <span className="pname">{w.name}</span>
                <button className="btn btn-primary sm" onClick={() => decide(w.requestId, true)}><Check size={14} /> Admit</button>
                <button className="btn btn-ghost sm" onClick={() => decide(w.requestId, false)}>Decline</button>
              </div>
            ))}
          </section>
        )}
        <section>
          <div className="sec-head"><span>In the meeting · {participants.length}</span></div>
          {participants.map((p) => (
            <div className="person" key={p.identity}>
              <span className="avatar">{initial(p)}</span>
              <span className="pname">{p.name || p.identity}{p.isLocal ? ' (You)' : ''}</span>
              {p.attributes?.hand && <Hand size={16} className="hand-ico" aria-label="Hand raised" />}
              <span className={`mic-state${p.isMicrophoneEnabled ? '' : ' off'}`} title={p.isMicrophoneEnabled ? 'Mic on' : 'Mic off'}>
                {p.isMicrophoneEnabled ? <Mic size={16} aria-label="Mic on" /> : <MicOff size={16} aria-label="Mic off" />}
              </span>
              {!p.isLocal && (isHost && confirm === p.identity ? (
                <span className="pact confirm">
                  <span className="small">Remove?</span>
                  <button className="btn btn-danger sm" onClick={() => { mod('remove', p.identity, p.name || 'them'); setConfirm(null) }}>Remove</button>
                  <button className="btn btn-ghost sm" onClick={() => setConfirm(null)}>Cancel</button>
                </span>
              ) : (
                <span className="pact">
                  {p.isMicrophoneEnabled
                    ? <button className="btn btn-ghost sm" onClick={() => mod('mute', p.identity, p.name || 'them')} title={`Mute ${p.name || ''}`} aria-label={`Mute ${p.name || p.identity}`}><MicOff size={14} /> Mute</button>
                    : <button className="btn btn-ghost sm" onClick={() => mod('unmute', p.identity, p.name || 'them')} title={`Unmute ${p.name || ''}`} aria-label={`Unmute ${p.name || p.identity}`}><Mic size={14} /> Unmute</button>}
                  {isHost && <button className="ibtn sm" onClick={() => setConfirm(p.identity)} title={`Remove ${p.name || ''} from meeting`} aria-label={`Remove ${p.name || p.identity} from meeting`}><UserX size={16} /></button>}
                </span>
              ))}
            </div>
          ))}
        </section>
        <p className="small"><button className="btn btn-link sm" onClick={openLog}>Diagnostic log</button></p>
      </div>
    </aside>
  )
}
