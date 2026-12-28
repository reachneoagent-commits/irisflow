import React, { useEffect, useState, useSyncExternalStore } from 'react'
import { X } from 'lucide-react'
import { getLog, clearLog, subscribe, formatLog } from './diag.js'
import { toast } from './ui.jsx'
import { copyText } from './Invite.jsx'

// Opened from "Diagnostic log" links or Ctrl/Cmd+Shift+L. Share the copy with whoever is fixing the problem.
export default function Diagnostics() {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const on = () => setOpen(true)
    window.addEventListener('iris-open-log', on)
    return () => window.removeEventListener('iris-open-log', on)
  }, [])
  const entries = useSyncExternalStore(subscribe, getLog)
  useEffect(() => {
    if (!open) return
    const k = (e) => { if (e.key === 'Escape') setOpen(false) }
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  }, [open])
  if (!open) return null
  const download = () => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([formatLog()], { type: 'text/plain' }))
    a.download = `irisflow-log-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.txt`
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  const time = (t) => new Date(t).toLocaleTimeString()
  return (
    <div className="diag-back" onClick={() => setOpen(false)}>
      <div className="diag" role="dialog" aria-label="Diagnostic log" onClick={(e) => e.stopPropagation()}>
        <div className="panel-head"><h3>Diagnostic log</h3><button className="ibtn sm" onClick={() => setOpen(false)} aria-label="Close" title="Close"><X size={18} /></button></div>
        <p className="muted small">What this app saw, newest last. Tokens and chat are never recorded. Copy it and send it to whoever is fixing the problem.</p>
        <div className="diag-list" tabIndex={0}>
          {entries.length === 0 && <p className="muted small">Nothing recorded yet.</p>}
          {entries.map((e, i) => <div key={i} className={`diag-row k-${e.kind}`}><span className="dt">{time(e.t)}</span><span className="dk">{e.kind}</span><span className="dm">{e.msg}</span></div>)}
        </div>
        <div className="diag-acts">
          <button className="btn btn-primary sm" onClick={async () => { await copyText(formatLog()); toast('Log copied') }}>Copy log</button>
          <button className="btn btn-ghost sm" onClick={download}>Download</button>
          <button className="btn btn-link sm" onClick={clearLog}>Clear</button>
        </div>
      </div>
    </div>
  )
}
