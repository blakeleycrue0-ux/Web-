import { useSyncExternalStore } from 'react'

export interface Timer { id: string; label: string; total: number; end: number | null; left: number; done: boolean }
let timers: Timer[] = []
const subs = new Set<() => void>()
let tick: ReturnType<typeof setInterval> | undefined
let snapshot = { timers, now: Date.now() }

function emit() { snapshot = { timers, now: Date.now() }; subs.forEach((s) => s()) }
function ensureTick() {
  if (tick) return
  tick = setInterval(() => {
    const now = Date.now(); let changed = false
    timers = timers.map((t) => {
      if (t.end && !t.done && now >= t.end) { changed = true; ring(); return { ...t, end: null, left: 0, done: true } }
      return t
    })
    if (timers.some((t) => t.end) || changed) emit()
    else { clearInterval(tick); tick = undefined }
  }, 250)
}

let ctx: AudioContext | undefined
export function unlockAudio() {
  try { ctx ??= new AudioContext(); if (ctx.state === 'suspended') void ctx.resume() } catch { /* sin audio */ }
}
function ring() {
  try {
    unlockAudio()
    if (ctx) {
      for (let k = 0; k < 4; k++) {
        const o = ctx.createOscillator(); const g = ctx.createGain()
        o.type = 'sine'; o.frequency.value = 880; o.connect(g); g.connect(ctx.destination)
        const t0 = ctx.currentTime + k * 0.35
        g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.25, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.28)
        o.start(t0); o.stop(t0 + 0.3)
      }
    }
    navigator.vibrate?.([200, 100, 200, 100, 400])
  } catch { /* ignore */ }
}

export const timerApi = {
  add(label: string, seconds: number, start = true) {
    const id = Math.random().toString(36).slice(2, 9)
    timers = [...timers, { id, label, total: seconds, end: start ? Date.now() + seconds * 1000 : null, left: seconds, done: false }]
    if (start) ensureTick(); emit(); return id
  },
  start(id: string) {
    timers = timers.map((t) => (t.id === id ? { ...t, end: Date.now() + t.left * 1000, done: false } : t))
    ensureTick(); emit()
  },
  pause(id: string) {
    const now = Date.now()
    timers = timers.map((t) => (t.id === id && t.end ? { ...t, left: Math.max(0, Math.round((t.end - now) / 1000)), end: null } : t))
    emit()
  },
  reset(id: string) { timers = timers.map((t) => (t.id === id ? { ...t, end: null, left: t.total, done: false } : t)); emit() },
  adjust(id: string, delta: number) {
    timers = timers.map((t) => {
      if (t.id !== id) return t
      if (t.end) return { ...t, end: t.end + delta * 1000, total: Math.max(1, t.total + delta) }
      const left = Math.max(1, t.left + delta); return { ...t, left, total: Math.max(left, t.total) }
    }); emit()
  },
  remove(id: string) { timers = timers.filter((t) => t.id !== id); emit() },
  clearDone() { timers = timers.filter((t) => !t.done); emit() },
}

export const remaining = (t: Timer, now: number) => (t.end ? Math.max(0, Math.ceil((t.end - now) / 1000)) : t.left)

export function useTimers() {
  return useSyncExternalStore(
    (cb) => { subs.add(cb); return () => subs.delete(cb) },
    () => snapshot,
  )
}
