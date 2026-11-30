import type { Ingredient } from '../types'

const FRACTIONS: [number, string][] = [[0.25, '¼'], [0.33, '⅓'], [0.5, '½'], [0.66, '⅔'], [0.75, '¾']]

/** Cantidad legible: gramos redondeados con criterio, fracciones para unidades pequeñas. */
export function formatQty(q: number | null, u: string): { qty: string; unit: string } {
  if (q == null) return { qty: '', unit: u }
  let v = q
  let unit = u
  if (unit === 'g' && v >= 1000) { v = v / 1000; unit = 'kg' }
  if (unit === 'ml' && v >= 1000) { v = v / 1000; unit = 'l' }
  if (unit === 'g' || unit === 'ml') {
    const r = v >= 500 ? Math.round(v / 10) * 10 : v >= 100 ? Math.round(v / 5) * 5 : v >= 20 ? Math.round(v) : Math.round(v * 2) / 2
    return { qty: fmt(r), unit }
  }
  if (unit === 'kg' || unit === 'l') return { qty: fmt(Math.round(v * 100) / 100), unit }
  const whole = Math.floor(v + 1e-9)
  const frac = v - whole
  const hit = FRACTIONS.find(([f]) => Math.abs(frac - f) < 0.09)
  if (hit) return { qty: `${whole > 0 ? whole : ''}${hit[1]}`, unit }
  return { qty: fmt(Math.round(v * 10) / 10), unit }
}

function fmt(n: number) {
  return Number.isInteger(n) ? String(n) : n.toLocaleString('es-ES', { maximumFractionDigits: 1 })
}

export function scaleIngredient(i: Ingredient, from: number, to: number): Ingredient {
  if (i.q == null || i.fixed || from <= 0) return i
  return { ...i, q: (i.q * to) / from }
}

export const pluralUnit = (u: string, qty: string) => {
  if (u === 'ud' || u === '') return ''
  if (qty === '1' || qty === '½' || qty === '¼') return u
  const map: Record<string, string> = { diente: 'dientes', hoja: 'hojas', rama: 'ramas', cda: 'cdas', cdta: 'cdtas', pizca: 'pizcas', loncha: 'lonchas', rodaja: 'rodajas', cabeza: 'cabezas', lata: 'latas', manojo: 'manojos', sobre: 'sobres' }
  return map[u] ?? u
}

export const fmtDuration = (min: number) => {
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  const m = min % 60
  return m ? `${h} h ${m} min` : `${h} h`
}

export const fmtClock = (sec: number) => {
  const s = Math.max(0, Math.round(sec))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const ss = s % 60
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}` : `${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`
}
