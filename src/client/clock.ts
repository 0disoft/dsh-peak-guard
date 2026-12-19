// One deadline for every visible composer, independent of the number of sessions.
const listeners = new Set<() => void>()
let minute = 0
let timer: number | undefined
function tick() {
  window.clearTimeout(timer)
  const now = Date.now()
  minute = Math.floor(now / 60000) * 60000
  timer = window.setTimeout(tick, minute + 60000 - now)
  for (const notify of listeners) notify()
}
export function subscribeClock(notify: () => void) {
  listeners.add(notify)
  if (listeners.size === 1) {
    window.addEventListener('focus', tick)
    document.addEventListener('visibilitychange', tick)
    tick()
  }
  return () => {
    listeners.delete(notify)
    if (listeners.size === 0) {
      window.clearTimeout(timer)
      window.removeEventListener('focus', tick)
      document.removeEventListener('visibilitychange', tick)
    }
  }
}
export const clockSnapshot = () => listeners.size ? minute : Math.floor(Date.now() / 60000) * 60000
