import { useSyncExternalStore } from 'react'
import { get as idbGet, set as idbSet } from 'idb-keyval'
import type { Recipe } from '../types'

export interface Collection { id: string; name: string; recipeIds: string[] }
export interface CookSession { recipeId: string; step: number; servings: number; startedAt: number; checked: number[] }
export interface ChatMessage { role: 'user' | 'assistant'; content: string; at: number }
export interface Conversation { id: string; title: string; recipeId?: string; messages: ChatMessage[]; updatedAt: number }

export interface State {
  favorites: string[]
  /** recetas de la biblioteca añadidas al recetario personal */
  saved: { id: string; at: number }[]
  mine: Recipe[]
  collections: Collection[]
  sessions: CookSession[]
  conversations: Conversation[]
  prepared: Record<string, number[]> // ingredientes marcados por receta
  servings: Record<string, number>
  prices: Record<string, Record<string, number>> // recetaId -> ingrediente -> €/kg
  recent: string[]
  ready: boolean
}

const initial: State = {
  favorites: [], saved: [], mine: [], collections: [], sessions: [], conversations: [],
  prepared: {}, servings: {}, prices: {}, recent: [], ready: false,
}

let state: State = initial
const listeners = new Set<() => void>()
const KEY = 'gastro-state-v1'

function emit() { listeners.forEach((l) => l()) }

let t: ReturnType<typeof setTimeout> | undefined
function persist() {
  clearTimeout(t)
  t = setTimeout(() => {
    const { ready, ...rest } = state
    void idbSet(KEY, rest).catch(() => {
      try { localStorage.setItem(KEY, JSON.stringify(rest)) } catch { /* sin almacenamiento */ }
    })
  }, 150)
}

export const getState = () => state
export function setState(patch: Partial<State> | ((s: State) => Partial<State>)) {
  const p = typeof patch === 'function' ? patch(state) : patch
  state = { ...state, ...p }
  emit()
  persist()
}

export function useStore<T>(sel: (s: State) => T): T {
  return useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => listeners.delete(cb) },
    () => sel(state),
  )
}

export async function hydrate() {
  let saved: Partial<State> | undefined
  try { saved = await idbGet(KEY) } catch { /* ignore */ }
  if (!saved) {
    try { const raw = localStorage.getItem(KEY); if (raw) saved = JSON.parse(raw) } catch { /* ignore */ }
  }
  state = { ...initial, ...(saved ?? {}), ready: true }
  emit()
}

/* ---------- acciones ---------- */
export const toggleFavorite = (id: string) =>
  setState((s) => ({ favorites: s.favorites.includes(id) ? s.favorites.filter((x) => x !== id) : [...s.favorites, id] }))

export const toggleSaved = (id: string) =>
  setState((s) => ({ saved: s.saved.some((x) => x.id === id) ? s.saved.filter((x) => x.id !== id) : [{ id, at: Date.now() }, ...s.saved] }))

export const touchRecent = (id: string) =>
  setState((s) => ({ recent: [id, ...s.recent.filter((x) => x !== id)].slice(0, 12) }))

export function upsertMine(r: Recipe) {
  setState((s) => {
    const prev = s.mine.find((x) => x.id === r.id)
    const history = [...(prev?.history ?? []), ...(prev ? [{ at: Date.now(), title: prev.title }] : [])].slice(-20)
    const next = { ...r, mine: true, updatedAt: Date.now(), history }
    return { mine: prev ? s.mine.map((x) => (x.id === r.id ? next : x)) : [next, ...s.mine] }
  })
}
export const deleteMine = (id: string) =>
  setState((s) => ({
    mine: s.mine.filter((x) => x.id !== id),
    favorites: s.favorites.filter((x) => x !== id),
    collections: s.collections.map((c) => ({ ...c, recipeIds: c.recipeIds.filter((x) => x !== id) })),
  }))

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)

export function addCollection(name: string) {
  const c = { id: uid(), name, recipeIds: [] as string[] }
  setState((s) => ({ collections: [...s.collections, c] }))
  return c.id
}
export const renameCollection = (id: string, name: string) =>
  setState((s) => ({ collections: s.collections.map((c) => (c.id === id ? { ...c, name } : c)) }))
export const removeCollection = (id: string) =>
  setState((s) => ({ collections: s.collections.filter((c) => c.id !== id) }))
export const toggleInCollection = (cid: string, rid: string) =>
  setState((s) => ({
    collections: s.collections.map((c) =>
      c.id === cid ? { ...c, recipeIds: c.recipeIds.includes(rid) ? c.recipeIds.filter((x) => x !== rid) : [...c.recipeIds, rid] } : c),
  }))

export const setServings = (rid: string, n: number) =>
  setState((s) => ({ servings: { ...s.servings, [rid]: n } }))
export const togglePrepared = (rid: string, idx: number) =>
  setState((s) => {
    const cur = s.prepared[rid] ?? []
    return { prepared: { ...s.prepared, [rid]: cur.includes(idx) ? cur.filter((x) => x !== idx) : [...cur, idx] } }
  })
export const setPrice = (rid: string, ing: string, v: number) =>
  setState((s) => ({ prices: { ...s.prices, [rid]: { ...(s.prices[rid] ?? {}), [ing]: v } } }))

export const saveSession = (sess: CookSession) =>
  setState((s) => ({ sessions: [sess, ...s.sessions.filter((x) => x.recipeId !== sess.recipeId)] }))
export const endSession = (rid: string) =>
  setState((s) => ({ sessions: s.sessions.filter((x) => x.recipeId !== rid) }))

export const saveConversation = (c: Conversation) =>
  setState((s) => ({ conversations: [c, ...s.conversations.filter((x) => x.id !== c.id)].slice(0, 40) }))

export function exportData(): string {
  const { ready, ...rest } = state
  return JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), ...rest }, null, 2)
}
export function importData(json: string) {
  const d = JSON.parse(json)
  if (!d || typeof d !== 'object') throw new Error('Archivo no válido')
  setState((s) => ({
    mine: mergeBy(s.mine, d.mine ?? [], (r: Recipe) => r.id),
    favorites: Array.from(new Set([...s.favorites, ...(d.favorites ?? [])])),
    collections: mergeBy(s.collections, d.collections ?? [], (c: Collection) => c.id),
    saved: mergeBy(s.saved, d.saved ?? [], (x: { id: string }) => x.id),
  }))
}
function mergeBy<T>(a: T[], b: T[], key: (x: T) => string) {
  const m = new Map(a.map((x) => [key(x), x]))
  b.forEach((x) => m.set(key(x), x))
  return [...m.values()]
}
