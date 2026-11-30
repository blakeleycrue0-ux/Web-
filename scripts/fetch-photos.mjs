#!/usr/bin/env node
/**
 * Fotografías con licencia libre para cada receta, vía la imagen principal del artículo
 * de Wikipedia sobre ese plato (src/data/photo-sources.mjs) y los metadatos de Wikimedia Commons.
 * - Solo CC0, dominio público, CC BY y CC BY-SA. Se rechazan NC/ND, SVG y archivos pequeños.
 * - Respeta los límites de la API: pausas, reintentos con espera creciente. Reanudable.
 * - Nunca sustituye la foto de un plato por la de otro: sin fuente válida, sin foto.
 *   NODE_USE_ENV_PROXY=1 node scripts/fetch-photos.mjs [--only id1,id2] [--delay 4]
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import sharp from 'sharp'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const UA = 'RecetarioBuilder/0.1 (open-source cooking app prototype)'
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > -1 ? process.argv[i + 1] : d }
const DELAY = Number(arg('--delay', 4)) * 1000
const only = (arg('--only', '') || '').split(',').filter(Boolean)
const ING = process.argv.includes('--ingredients')
const photosFile = join(root, ING ? 'src/data/landing-photos.json' : 'src/data/photos.json')
const stateFile = join(root, '.photo-state.json')
const outDir = join(root, ING ? '.cache/ingredients' : 'public/photos'); mkdirSync(outDir, { recursive: true })

const sources = (await import(pathToFileURL(join(root, ING ? 'src/data/ingredient-sources.mjs' : 'src/data/photo-sources.mjs')).href)).default
const lib = ING ? Object.keys(sources).map((id) => ({ id })) : JSON.parse(readFileSync(join(root, 'src/data/library.json'), 'utf8'))
const photos = existsSync(photosFile) ? JSON.parse(readFileSync(photosFile, 'utf8')) : {}
const state = existsSync(stateFile) ? JSON.parse(readFileSync(stateFile, 'utf8')) : { lead: {} }
const save = () => { writeFileSync(photosFile, JSON.stringify(photos, null, 1)); writeFileSync(stateFile, JSON.stringify(state, null, 1)) }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const strip = (h = '') => h.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#0?39;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim()
const OK_LIC = /^(cc0|public domain|pd\b|cc[- ]by(?![- ]n)(?:[- ]sa)?)/i

let last = 0
async function get(url, tries = 12) {
  for (let k = 0; k < tries; k++) {
    const wait = Math.max(0, last + DELAY - Date.now()); if (wait) await sleep(wait)
    last = Date.now()
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA, 'Api-User-Agent': UA } })
      if (r.status === 404) return null
      if (r.status === 429 || r.status >= 500) { const ra = Number(r.headers.get('retry-after')); const w = ra > 0 ? Math.min(900, ra + 5) : Math.min(240, 20 * 2 ** k); console.log(`  ${r.status}; espero ${w}s (retry-after ${ra || '-'})`); await sleep(w * 1000); continue }
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      return r
    } catch (e) { if (k === tries - 1) throw e; await sleep(15000) }
  }
  throw new Error('demasiados reintentos')
}

const fileOf = (src) => {
  const parts = src.split('?')[0].split('/')
  return decodeURIComponent(parts.includes('thumb') ? parts[parts.length - 2] : parts[parts.length - 1])
}

// Resuelve de golpe la imagen principal de muchos artículos (action=query&prop=pageimages).
async function prefetch(specs) {
  const byLang = {}
  for (const spec of new Set(specs)) {
    if (state.lead[spec] !== undefined) continue
    const [lang, ...rest] = spec.split(':'); (byLang[lang] ??= []).push({ spec, title: rest.join(':').replace(/_/g, ' ') })
  }
  for (const [lang, items] of Object.entries(byLang)) {
    for (let i = 0; i < items.length; i += 40) {
      const chunk = items.slice(i, i + 40)
      const u = new URL(`https://${lang}.wikipedia.org/w/api.php`)
      Object.entries({ action: 'query', format: 'json', redirects: 1, prop: 'pageimages', piprop: 'name|original', pilimit: 50, titles: chunk.map((c) => c.title).join('|') }).forEach(([k, v]) => u.searchParams.set(k, v))
      const j = await (await get(u.toString())).json()
      const alias = new Map()
      for (const n of j.query?.normalized ?? []) alias.set(n.from, n.to)
      for (const n of j.query?.redirects ?? []) alias.set(n.from, n.to)
      const pages = Object.values(j.query?.pages ?? {})
      for (const c of chunk) {
        let t = c.title; for (let k = 0; k < 3; k++) t = alias.get(t) ?? t
        const p = pages.find((x) => x.title === t)
        const o = p?.original
        state.lead[c.spec] = p && o ? { file: p.pageimage ?? fileOf(o.source), w: o.width, h: o.height, page: p.title, lang } : null
      }
      save(); console.log(`lote ${lang}: ${chunk.length} artículos`)
    }
  }
}

async function lead(spec) {
  if (state.lead[spec] !== undefined) return state.lead[spec]
  const [lang, ...rest] = spec.split(':'); const title = rest.join(':')
  const r = await get(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`)
  if (!r) { state.lead[spec] = null; save(); return null }
  const j = await r.json()
  const o = j.originalimage
  const res = o ? { file: fileOf(o.source), w: o.width, h: o.height, page: j.title, lang } : null
  state.lead[spec] = res; save(); return res
}

async function meta(files) {
  const out = {}
  for (let i = 0; i < files.length; i += 40) {
    const chunk = files.slice(i, i + 40)
    const u = new URL('https://es.wikipedia.org/w/api.php') // sirve también los archivos de Commons (repositorio compartido)
    Object.entries({ action: 'query', format: 'json', titles: chunk.map((f) => `File:${f}`).join('|'), prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata' }).forEach(([k, v]) => u.searchParams.set(k, v))
    const j = await (await get(u.toString())).json()
    const norm = new Map((j.query?.normalized ?? []).map((n) => [n.to, n.from]))
    for (const p of Object.values(j.query?.pages ?? {})) {
      const ii = p.imageinfo?.[0]; if (!ii) continue
      const m = ii.extmetadata ?? {}
      const name = p.title.replace(/^[^:]+:/, '')
      const from = (norm.get(p.title) ?? p.title).replace(/^[^:]+:/, '')
      const rec = { title: name, url: ii.url, w: ii.width, h: ii.height, mime: ii.mime, page: ii.descriptionurl, lic: strip(m.LicenseShortName?.value), artist: strip(m.Artist?.value) }
      out[from.replace(/ /g, '_')] = rec; out[name.replace(/ /g, '_')] = rec
    }
  }
  return out
}

const todo = lib.filter((r) => !photos[r.id] && sources[r.id] && (!only.length || only.includes(r.id)))
console.log(`${todo.length} recetas por resolver (${Object.keys(photos).length} ya con foto).`)

// 1) imagen principal de cada artículo
await prefetch(todo.flatMap((r) => sources[r.id]))
const picks = {}
for (const r of todo) {
  for (const spec of sources[r.id]) {
    try {
      const l = await lead(spec)
      if (l && !/\.(svg|gif|webm|ogv|pdf|tiff?)$/i.test(l.file) && l.w >= 700 && l.h >= 500) { picks[r.id] = { spec, ...l }; break }
      console.log(`· ${r.id} ${spec}: ${l ? `descartada (${l.file} ${l.w}x${l.h})` : 'sin imagen'}`)
    } catch (e) { console.log(`· ${r.id} ${spec}: ${e.message}`) }
  }
  if (picks[r.id]) console.log(`· ${r.id} ← ${picks[r.id].spec} → ${picks[r.id].file}`)
}

// 2) licencias en lote
const metas = await meta([...new Set(Object.values(picks).map((p) => p.file))])

// 3) descarga
for (const [id, p] of Object.entries(picks)) {
  const m = metas[p.file] ?? metas[p.file.replace(/ /g, '_')]
  if (!m) { console.log(`✘ ${id}: sin metadatos de ${p.file}`); continue }
  if (!OK_LIC.test(m.lic) || /\bnc\b|\bnd\b|non-?commercial/i.test(m.lic)) { console.log(`✘ ${id}: licencia no admitida (${m.lic})`); continue }
  try {
    const r = await get(m.url)
    const buf = Buffer.from(await r.arrayBuffer())
    await sharp(buf).rotate().resize({ width: 1400, height: 1400, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 80, mozjpeg: true }).toFile(join(outDir, `${id}.jpg`))
    photos[id] = { file: `${id}.jpg`, credit: `${m.artist || 'Autor desconocido'} / Wikimedia Commons`, license: m.lic, sourceUrl: m.page, original: m.title, article: `${p.lang}.wikipedia.org/${p.page}` }
    save(); console.log(`✔ ${id} (${m.lic})`)
  } catch (e) { console.log(`✘ ${id}: ${e.message}`) }
}
console.log(`\nFotografías: ${Object.keys(photos).length}/${lib.length}`)
