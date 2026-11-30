#!/usr/bin/env node
/**
 * Construye src/data/library.json a partir de src/data/recipes/*.mjs (+ src/data/photos.json).
 * Valida cada receta y falla si hay errores o si no se alcanzan las 100 recetas.
 *   node scripts/build-library.mjs          -> construye y valida
 *   node scripts/build-library.mjs --check  -> solo valida
 */
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dir = join(root, 'src/data/recipes')
const CATS = ['Española', 'Mediterránea', 'Internacional', 'Carnes', 'Pescados y mariscos', 'Arroces y pastas', 'Verduras, cremas y sopas', 'Pastelería', 'Básicos, salsas y fondos', 'Panadería']
const TARGET = { 'Española': 15, 'Mediterránea': 10, 'Internacional': 10, 'Carnes': 10, 'Pescados y mariscos': 10, 'Arroces y pastas': 10, 'Verduras, cremas y sopas': 10, 'Pastelería': 10, 'Básicos, salsas y fondos': 10, 'Panadería': 5 }
const UNITS = new Set(['g', 'kg', 'ml', 'l', 'ud', 'cda', 'cdta', 'pizca', 'diente', 'hoja', 'rama', 'loncha', 'rodaja', 'manojo', 'puñado', 'sobre', 'tira', 'cl', 'lata', 'cabeza'])

const num = (s) => {
  s = s.trim().replace(',', '.')
  if (/^\d+\/\d+$/.test(s)) { const [a, b] = s.split('/'); return +a / +b }
  if (/^\d+\s+\d+\/\d+$/.test(s)) { const [w, f] = s.split(/\s+/); const [a, b] = f.split('/'); return +w + +a / +b }
  return Number(s)
}

function parseIng(lines) {
  let group
  const out = []
  for (const l of lines) {
    if (l.startsWith('#')) { group = l.slice(1).trim(); continue }
    const [qu, name, note, flags = ''] = l.split('|').map((x) => x.trim())
    let q = null, u = ''
    if (qu) {
      const m = qu.match(/^([\d.,/ ]+?)\s*([a-zñ]+)?$/i)
      if (!m) throw new Error(`cantidad ilegible "${qu}" en "${l}"`)
      q = num(m[1]); u = (m[2] || 'ud').toLowerCase()
    }
    const ing = { q, u, name }
    if (note) ing.note = note
    if (group) ing.group = group
    const w = flags.match(/w(\d+)/); if (w) ing.waste = +w[1]
    if (/fix/.test(flags)) ing.fixed = true
    out.push(ing)
  }
  return out
}

const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
function autoUses(ings, text) {
  const t = norm(text)
  const uses = []
  ings.forEach((i, idx) => {
    const words = norm(i.name).split(/[\s,()/]+/).filter((w) => w.length > 3)
    const stems = words.map((w) => w.replace(/(es|s)$/, ''))
    if (stems.length && stems.some((st) => st.length > 3 && t.includes(st))) uses.push(idx)
  })
  return uses
}

function parseSteps(lines, ings) {
  return lines.map((l) => {
    const [title, text, timer, temp, photo] = l.split('|').map((x) => x.trim())
    const s = { title, text }
    if (timer) s.timer = Math.round(Number(timer) * 60)
    if (temp) s.temp = { c: Number(temp) }
    if (photo) s.photo = photo
    const uses = autoUses(ings, `${title} ${text}`)
    if (uses.length) s.uses = uses
    return s
  })
}

export function build(raw, photos) {
  const ingredients = parseIng(raw.ing)
  const r = {
    id: raw.id, title: raw.title, description: raw.desc, category: raw.cat, region: raw.region,
    difficulty: raw.diff, servings: raw.serv, prepMin: raw.prep, cookMin: raw.cook,
    ...(raw.rest ? { restMin: raw.rest } : {}),
    ingredients, steps: parseSteps(raw.steps, ingredients),
    tools: raw.tools ?? [], techniques: raw.tech ?? [], allergens: raw.all ?? [],
    ...(raw.notes ? { notes: raw.notes } : {}), ...(raw.storage ? { storage: raw.storage } : {}),
    tags: raw.tags ?? [],
    sources: (raw.src ?? []).map((s) => ({ name: s.n, ...(s.u ? { url: s.u } : {}), ...(s.note ? { note: s.note } : {}) })),
    verified: !!raw.ver, ...(raw.vnote ? { verifyNote: raw.vnote } : {}),
    photo: photos[raw.id] ?? null,
  }
  return r
}

export function validate(recipes) {
  const errs = [], warns = []
  const ids = new Set(), titles = new Set()
  for (const r of recipes) {
    const e = (m) => errs.push(`${r.id}: ${m}`)
    if (ids.has(r.id)) e('id duplicado'); ids.add(r.id)
    if (titles.has(r.title.toLowerCase())) e('título duplicado'); titles.add(r.title.toLowerCase())
    if (!/^[a-z0-9-]+$/.test(r.id)) e('id no válido')
    if (!CATS.includes(r.category)) e(`categoría desconocida ${r.category}`)
    if (!r.description || r.description.length < 40) e('descripción corta')
    if (![1, 2, 3].includes(r.difficulty)) e('dificultad')
    if (!(r.servings > 0)) e('raciones')
    if (!(r.prepMin >= 0 && r.cookMin >= 0)) e('tiempos')
    if (r.prepMin + r.cookMin + (r.restMin ?? 0) <= 0) e('tiempo total 0')
    if (r.ingredients.length < 3) e('menos de 3 ingredientes')
    if (r.steps.length < 3) e('menos de 3 pasos')
    r.ingredients.forEach((i) => {
      if (!i.name) e('ingrediente sin nombre')
      if (i.q != null && !(i.q > 0)) e(`cantidad no válida en ${i.name}`)
      if (i.q != null && !UNITS.has(i.u)) e(`unidad desconocida "${i.u}" en ${i.name}`)
      if (i.q == null && !i.note) warns.push(`${r.id}: ${i.name} sin cantidad ni nota`)
    })
    r.steps.forEach((s, n) => {
      if (!s.title || !s.text) e(`paso ${n + 1} incompleto`)
      else if (s.text.length < 25) warns.push(`${r.id}: paso ${n + 1} muy corto`)
      if (s.timer && s.timer > 60 * 60 * 72) e(`temporizador absurdo en paso ${n + 1}`)
    })
    // coherencia: la suma de temporizadores no puede exceder mucho el tiempo total
    const timers = r.steps.reduce((a, s) => a + (s.timer ?? 0), 0) / 60
    const total = r.prepMin + r.cookMin + (r.restMin ?? 0)
    if (timers > total * 1.35 + 10) warns.push(`${r.id}: temporizadores (${Math.round(timers)} min) superan el tiempo total (${total} min)`)
    if (!r.sources.length) e('sin fuentes')
    r.sources.forEach((s) => { if (s.url && !/^https:\/\//.test(s.url)) e('url de fuente no válida') })
    if (!r.verified && !r.verifyNote) e('receta no verificada sin nota que lo explique')
    if (!r.techniques.length) warns.push(`${r.id}: sin técnicas`)
    if (!r.tools.length) warns.push(`${r.id}: sin utensilios`)
  }
  return { errs, warns }
}

async function main() {
  const check = process.argv.includes('--check')
  const photosFile = join(root, 'src/data/photos.json')
  const photos = existsSync(photosFile) ? JSON.parse(readFileSync(photosFile, 'utf8')) : {}
  const files = readdirSync(dir).filter((f) => f.endsWith('.mjs')).sort()
  const recipes = []
  for (const f of files) {
    const mod = await import(pathToFileURL(join(dir, f)).href)
    for (const raw of mod.default) {
      try { recipes.push(build(raw, photos)) } catch (err) { console.error(`ERROR ${f}/${raw.id}: ${err.message}`); process.exitCode = 1 }
    }
  }
  const { errs, warns } = validate(recipes)
  const by = {}
  recipes.forEach((r) => (by[r.category] = (by[r.category] ?? 0) + 1))
  console.log(`\nRecetas: ${recipes.length}`)
  for (const c of CATS) console.log(`  ${(by[c] ?? 0).toString().padStart(3)} / ${TARGET[c]}  ${c}`)
  const ver = recipes.filter((r) => r.verified).length
  const ph = recipes.filter((r) => r.photo).length
  console.log(`Verificadas con fuente externa: ${ver}/${recipes.length} · con fotografía: ${ph}/${recipes.length}`)
  warns.slice(0, 40).forEach((w) => console.log('  aviso:', w))
  if (warns.length > 40) console.log(`  … y ${warns.length - 40} avisos más`)
  errs.forEach((x) => console.error('  ERROR:', x))
  if (recipes.length < 100) { console.error(`FALTAN RECETAS: ${recipes.length} < 100`); process.exitCode = 1 }
  if (errs.length) process.exitCode = 1
  if (!check && !errs.length) {
    writeFileSync(join(root, 'src/data/library.json'), JSON.stringify(recipes))
    console.log('Escrito src/data/library.json')
  }
  console.log(process.exitCode ? '\nRESULTADO: FALLA' : '\nRESULTADO: OK')
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) main()
