import { describe, it, expect } from 'vitest'
import { formatQty, scaleIngredient, fmtDuration, fmtClock } from './scale'
import { convert, convertTemp, UNITS } from './units'
import { applyFilters, emptyFilters, norm } from './search'
import { parseCommand } from './voice'
import lib from '../data/library.json'
import type { Recipe } from '../types'
import { CATEGORIES, totalMin } from '../types'

const recipes = lib as unknown as Recipe[]

describe('escalado de raciones', () => {
  it('escala linealmente y respeta ingredientes fijos', () => {
    expect(scaleIngredient({ q: 200, u: 'g', name: 'a' }, 4, 8).q).toBe(400)
    expect(scaleIngredient({ q: 5, u: 'g', name: 'sal', fixed: true }, 4, 8).q).toBe(5)
    expect(scaleIngredient({ q: null, u: '', name: 'sal' }, 4, 8).q).toBeNull()
  })
  it('formatea cantidades con criterio', () => {
    expect(formatQty(1500, 'g')).toEqual({ qty: '1,5', unit: 'kg' })
    expect(formatQty(0.5, 'ud')).toEqual({ qty: '½', unit: 'ud' })
    expect(formatQty(2.25, 'cda')).toEqual({ qty: '2¼', unit: 'cda' })
    expect(formatQty(null, 'g').qty).toBe('')
    expect(formatQty(1234, 'ml').unit).toBe('l')
  })
  it('formatea duraciones', () => {
    expect(fmtDuration(45)).toBe('45 min')
    expect(fmtDuration(90)).toBe('1 h 30 min')
    expect(fmtClock(65)).toBe('01:05')
    expect(fmtClock(3725)).toBe('1:02:05')
  })
})

describe('conversor', () => {
  const u = (id: string) => UNITS.find((x) => x.id === id)!
  it('convierte peso y volumen', () => {
    expect(convert(1, u('kg'), u('g'))).toBe(1000)
    expect(convert(1, u('lb'), u('g'))).toBeCloseTo(453.59, 1)
    expect(convert(250, u('ml'), u('taza'))).toBeCloseTo(1.04, 2)
  })
  it('convierte temperaturas', () => {
    expect(convertTemp(100, 'c', 'f')).toBe(212)
    expect(convertTemp(32, 'f', 'c')).toBe(0)
    expect(convertTemp(0, 'c', 'k')).toBeCloseTo(273.15)
  })
})

describe('voz', () => {
  it('interpreta comandos en español', () => {
    expect(parseCommand('siguiente paso')).toBe('next')
    expect(parseCommand('Vuelve atrás')).toBe('prev')
    expect(parseCommand('repite por favor')).toBe('repeat')
    expect(parseCommand('inicia el temporizador')).toBe('timer-start')
    expect(parseCommand('hola')).toBeNull()
  })
})

describe('biblioteca inicial', () => {
  it('tiene al menos 100 recetas distintas con la distribución pedida', () => {
    expect(recipes.length).toBeGreaterThanOrEqual(100)
    expect(new Set(recipes.map((r) => r.id)).size).toBe(recipes.length)
    expect(new Set(recipes.map((r) => r.title.toLowerCase())).size).toBe(recipes.length)
    const by: Record<string, number> = {}
    recipes.forEach((r) => (by[r.category] = (by[r.category] ?? 0) + 1))
    const min = { 'Española': 15, 'Mediterránea': 10, 'Internacional': 10, 'Carnes': 10, 'Pescados y mariscos': 10, 'Arroces y pastas': 10, 'Verduras, cremas y sopas': 10, 'Pastelería': 10, 'Básicos, salsas y fondos': 10, 'Panadería': 5 }
    for (const c of CATEGORIES) expect(by[c] ?? 0).toBeGreaterThanOrEqual(min[c])
  })
  it('cada receta está completa y es coherente', () => {
    for (const r of recipes) {
      expect(r.ingredients.length, r.id).toBeGreaterThanOrEqual(3)
      expect(r.steps.length, r.id).toBeGreaterThanOrEqual(3)
      expect(r.sources.length, r.id).toBeGreaterThan(0)
      expect(totalMin(r), r.id).toBeGreaterThan(0)
      r.ingredients.forEach((i) => { if (i.q != null) expect(i.q, `${r.id} ${i.name}`).toBeGreaterThan(0) })
      if (!r.verified) expect(r.verifyNote, r.id).toBeTruthy()
      r.sources.forEach((s) => { if (s.url) expect(s.url.startsWith('https://'), r.id).toBe(true) })
    }
  })
  it('incluye las elaboraciones clásicas pedidas', () => {
    const ids = new Set(recipes.map((r) => r.id))
    for (const id of ['tortilla-de-patatas', 'croquetas-de-jamon', 'bechamel', 'crema-pastelera', 'pasta-sable', 'brazo-de-gitano', 'salsa-holandesa', 'salsa-espanola', 'fondo-blanco-de-ave', 'fondo-oscuro-de-ternera', 'risotto-de-setas', 'focaccia']) expect(ids.has(id), id).toBe(true)
  })
})

describe('buscador y filtros', () => {
  const ctx = { favorites: [], saved: [] as string[] }
  it('busca sin acentos ni mayúsculas', () => {
    expect(norm('Jamón')).toBe('jamon')
    expect(applyFilters(recipes, { ...emptyFilters, q: 'JAMON' }, ctx).some((r) => r.id === 'croquetas-de-jamon')).toBe(true)
  })
  it('filtra por categoría, dificultad, tiempo, técnica e ingrediente', () => {
    const c = applyFilters(recipes, { ...emptyFilters, cats: ['Panadería'] }, ctx)
    expect(c.length).toBeGreaterThanOrEqual(5); expect(c.every((r) => r.category === 'Panadería')).toBe(true)
    expect(applyFilters(recipes, { ...emptyFilters, diff: [1] }, ctx).every((r) => r.difficulty === 1)).toBe(true)
    expect(applyFilters(recipes, { ...emptyFilters, maxMin: 30 }, ctx).every((r) => totalMin(r) <= 30)).toBe(true)
    expect(applyFilters(recipes, { ...emptyFilters, techs: ['Emulsión'] }, ctx).length).toBeGreaterThan(0)
    const ing = applyFilters(recipes, { ...emptyFilters, ings: ['tomate', 'ajo'] }, ctx)
    expect(ing.length).toBeGreaterThan(0)
    ing.forEach((r) => { const t = norm(r.ingredients.map((i) => i.name).join('|')); expect(t.includes('tomate') && t.includes('ajo')).toBe(true) })
  })
  it('ordena', () => {
    const t = applyFilters(recipes, { ...emptyFilters, sort: 'tiempo' }, ctx)
    for (let i = 1; i < t.length; i++) expect(totalMin(t[i - 1])).toBeLessThanOrEqual(totalMin(t[i]))
  })
  it('filtra favoritas y guardadas', () => {
    expect(applyFilters(recipes, { ...emptyFilters, only: 'favoritas' }, { favorites: ['bechamel'] as never[], saved: [] }).map((r) => r.id)).toEqual(['bechamel'])
    expect(applyFilters(recipes, { ...emptyFilters, only: 'guardadas' }, { favorites: [], saved: ['hummus'] }).map((r) => r.id)).toEqual(['hummus'])
  })
})
