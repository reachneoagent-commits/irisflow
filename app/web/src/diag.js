// Diagnostic log: a short trail of what the app saw (connection changes, why a call ended, host actions),
// kept in memory and in this browser so it survives a reload. It never records tokens, host grants or chat.
const KEY = 'iris.log', MAX = 400
let entries = []
try { entries = JSON.parse(localStorage.getItem(KEY) || '[]').slice(-MAX) } catch { /* private mode or bad data */ }
const subs = new Set()
let timer = 0
const save = () => { clearTimeout(timer); timer = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(entries)) } catch { /* full or blocked */ } }, 500) }

export function log(kind, msg) {
  entries.push({ t: Date.now(), kind, msg: String(msg).slice(0, 400) })
  if (entries.length > MAX) entries = entries.slice(-MAX)
  save(); subs.forEach((f) => f())
}
export const getLog = () => entries
export const clearLog = () => { entries = []; save(); subs.forEach((f) => f()) }
export const subscribe = (f) => { subs.add(f); return () => subs.delete(f) }
export const openLog = () => window.dispatchEvent(new Event('iris-open-log'))

const pad = (n) => String(n).padStart(2, '0')
const stamp = (t) => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}` }
export function formatLog() {
  const head = [`Irisflow diagnostic log`, `Page: ${location.origin}${location.pathname}`, `App: ${new URLSearchParams(location.search).get('app') || 'browser'}`, `Browser: ${navigator.userAgent}`, `Online: ${navigator.onLine}`, `Saved: ${stamp(Date.now())}`, '']
  return head.concat(entries.map((e) => `${stamp(e.t)}  ${e.kind.padEnd(8)} ${e.msg}`)).join('\n')
}

let started = false
export function startDiag() {
  if (started) return
  started = true
  log('app', `opened ${location.pathname.replace(/^\/(r|s)\/.*/, '/$1/…')}`)
  addEventListener('online', () => log('network', 'back online'))
  addEventListener('offline', () => log('network', 'went offline'))
  document.addEventListener('visibilitychange', () => log('page', document.hidden ? 'hidden (tab or app in background)' : 'visible again'))
  addEventListener('error', (e) => log('error', `${e.message || 'script error'}`))
  addEventListener('unhandledrejection', (e) => log('error', `unhandled: ${e.reason?.message || e.reason}`))
  addEventListener('keydown', (e) => { if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'l') { e.preventDefault(); openLog() } })
}
