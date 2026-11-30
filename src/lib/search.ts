import type { Recipe } from '../types'
import { totalMin } from '../types'

export const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

export interface Filters {
  q: string
  cats: string[]
  diff: number[]
  maxMin: number | null
  techs: string[]
  ings: string[]
  sort: 'relevancia' | 'titulo' | 'tiempo' | 'dificultad' | 'recientes'
  only: 'todas' | 'favoritas' | 'guardadas' | 'mias'
}
export const emptyFilters: Filters = { q: '', cats: [], diff: [], maxMin: null, techs: [], ings: [], sort: 'relevancia', only: 'todas' }

const cache = new WeakMap<Recipe, { text: string; ing: string; title: string }>()
function index(r: Recipe) {
  let c = cache.get(r)
  if (!c) {
    c = {
      title: norm(r.title),
      ing: norm(r.ingredients.map((i) => i.name).join(' | ')),
      text: norm([r.title, r.description, r.category, r.region ?? '', ...(r.tags ?? []), ...r.techniques, ...r.ingredients.map((i) => i.name)].join(' ')),
    }
    cache.set(r, c)
  }
  return c
}

export function applyFilters(all: Recipe[], f: Filters, ctx: { favorites: string[]; saved: string[] }): Recipe[] {
  const tokens = norm(f.q).split(/\s+/).filter(Boolean)
  const ings = f.ings.map(norm)
  const scored: { r: Recipe; s: number; i: number }[] = []
  all.forEach((r, i) => {
    if (f.cats.length && !f.cats.includes(r.category)) return
    if (f.diff.length && !f.diff.includes(r.difficulty)) return
    if (f.maxMin != null && totalMin(r) > f.maxMin) return
    if (f.techs.length && !f.techs.every((t) => r.techniques.includes(t))) return
    if (f.only === 'favoritas' && !ctx.favorites.includes(r.id)) return
    if (f.only === 'guardadas' && !ctx.saved.includes(r.id)) return
    if (f.only === 'mias' && !r.mine) return
    const ix = index(r)
    if (ings.length && !ings.every((g) => ix.ing.includes(g))) return
    let s = 0
    if (tokens.length) {
      for (const t of tokens) {
        if (!ix.text.includes(t)) return
        s += ix.title.includes(t) ? 10 : 1
        if (ix.title.startsWith(t)) s += 5
      }
    }
    scored.push({ r, s, i })
  })
  const by: Record<Filters['sort'], (a: typeof scored[number], b: typeof scored[number]) => number> = {
    relevancia: (a, b) => b.s - a.s || a.i - b.i,
    titulo: (a, b) => a.r.title.localeCompare(b.r.title, 'es'),
    tiempo: (a, b) => totalMin(a.r) - totalMin(b.r),
    dificultad: (a, b) => a.r.difficulty - b.r.difficulty || totalMin(a.r) - totalMin(b.r),
    recientes: (a, b) => (b.r.updatedAt ?? 0) - (a.r.updatedAt ?? 0) || a.i - b.i,
  }
  return scored.sort(by[f.sort]).map((x) => x.r)
}
