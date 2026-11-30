#!/usr/bin/env node
/**
 * Descarga fotografías con licencia libre de Wikimedia Commons para cada receta.
 * - Respeta los límites de la API (pausas largas, reintentos con espera creciente).
 * - Solo acepta CC0, dominio público, CC BY y CC BY-SA. Rechaza NC/ND.
 * - Exige que el nombre/descripción del archivo mencione el plato (ver photo-queries.mjs).
 * - Reanudable: lo ya descargado (src/data/photos.json) no se vuelve a pedir.
 *   node scripts/fetch-photos.mjs [--only id1,id2] [--delay 25]
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import sharp from 'sharp'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const UA = 'RecetarioBuilder/0.1 (open-source cooking app prototype)'
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > -1 ? process.argv[i + 1] : d }
const DELAY = Number(arg('--delay', 25)) * 1000
const only = arg('--only', '')?.split(',').filter(Boolean)
const photosFile = join(root, 'src/data/photos.json')
const rejectFile = join(root, 'src/data/photo-rejects.json')
const outDir = join(root, 'public/photos'); mkdirSync(outDir, { recursive: true })

const lib = JSON.parse(readFileSync(join(root, 'src/data/library.json'), 'utf8'))
const queries = (await import(pathToFileURL(join(root, 'src/data/photo-queries.mjs')).href)).default
const photos = existsSync(photosFile) ? JSON.parse(readFileSync(photosFile, 'utf8')) : {}
const rejects = existsSync(rejectFile) ? JSON.parse(readFileSync(rejectFile, 'utf8')) : {}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
const strip = (h = '') => h.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#039;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim()

const OK_LIC = /^(cc0|public domain|pd|cc[- ]by(?![- ]n)(?:[- ]sa)?)/i
const BAD_TITLE = /(logo|map|flag|diagram|menu|restaurant|bar |street|shop|market|poster|stamp|coat of arms|book|cover|icon|chart|plan |building|church|museum|festival|people|crowd)/i

let last = 0
async function api(url, tries = 7) {
  for (let k = 0; k < tries; k++) {
    const wait = Math.max(0, last + DELAY - Date.now()); if (wait) await sleep(wait)
    last = Date.now()
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA, 'Api-User-Agent': UA } })
      if (r.status === 429 || r.status >= 500) { const w = Math.min(300, 45 * 2 ** k); console.log(`  ${r.status}; espero ${w}s`); await sleep(w * 1000); continue }
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      return r
    } catch (e) { if (k === tries - 1) throw e; await sleep(20000) }
  }
  throw new Error('demasiados reintentos')
}

async function search(q) {
  const u = new URL('https://commons.wikimedia.org/w/api.php')
  Object.entries({ action: 'query', format: 'json', generator: 'search', gsrsearch: `${q} filetype:bitmap`, gsrnamespace: 6, gsrlimit: 12, prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata' })
    .forEach(([k, v]) => u.searchParams.set(k, v))
  const j = await (await api(u)).json()
  return Object.values(j.query?.pages ?? {}).map((p) => {
    const ii = p.imageinfo?.[0]; if (!ii) return null
    const m = ii.extmetadata ?? {}
    return {
      title: p.title.replace(/^File:/, ''), url: ii.url, w: ii.width, h: ii.height, mime: ii.mime, page: ii.descriptionurl,
      lic: strip(m.LicenseShortName?.value), artist: strip(m.Artist?.value), desc: strip(m.ImageDescription?.value),
      cats: strip(m.Categories?.value),
    }
  }).filter(Boolean)
}

function pick(cands, musts, id) {
  const bad = new Set(rejects[id] ?? [])
  const scored = cands.filter((c) => !bad.has(c.title)
    && /image\/(jpeg|png|webp)/.test(c.mime) && c.w >= 900 && c.h >= 600 && OK_LIC.test(c.lic) && !/\bnc\b|\bnd\b|non-?commercial/i.test(c.lic)
    && !BAD_TITLE.test(c.title)
    && musts.some((t) => norm(`${c.title} ${c.desc}`).includes(norm(t))))
    .map((c) => ({ c, s: (musts.filter((t) => norm(c.title).includes(norm(t))).length * 5) + Math.min(c.w, 4000) / 1000 + (c.h <= c.w * 1.3 ? 1 : 0) + (c.w >= c.h ? 0.5 : 0) }))
    .sort((a, b) => b.s - a.s)
  return scored[0]?.c
}

async function download(c, id) {
  const hash = (await import('node:crypto')).createHash('md5').update(c.title.replace(/ /g, '_')).digest('hex')
  const name = c.title.replace(/ /g, '_')
  const thumb = `https://upload.wikimedia.org/wikipedia/commons/thumb/${hash[0]}/${hash.slice(0, 2)}/${encodeURIComponent(name)}/1400px-${encodeURIComponent(name)}${/\.(png|webp)$/i.test(name) ? '.jpg' : ''}`
  let buf
  for (const u of [thumb, c.url]) {
    try { const r = await api(u, 4); buf = Buffer.from(await r.arrayBuffer()); break } catch (e) { console.log('  descarga falló:', String(e.message)) }
  }
  if (!buf) throw new Error('sin descarga')
  const file = `${id}.jpg`
  await sharp(buf).rotate().resize({ width: 1400, height: 1400, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 80, mozjpeg: true }).toFile(join(outDir, file))
  return file
}

const todo = lib.filter((r) => !photos[r.id] && queries[r.id] && (!only?.length || only.includes(r.id)))
console.log(`${todo.length} recetas sin foto con consultas definidas (de ${lib.length}).`)
for (const r of todo) {
  console.log(`\n· ${r.id}`)
  let chosen
  for (const spec of queries[r.id]) {
    const [q, m = ''] = spec.split('|'); const musts = m.split(',').map((x) => x.trim()).filter(Boolean)
    try {
      const cands = await search(q)
      chosen = pick(cands, musts.length ? musts : [q.split(' ')[0]], r.id)
      console.log(`  "${q}": ${cands.length} candidatos → ${chosen ? chosen.title + ' [' + chosen.lic + ']' : 'ninguno válido'}`)
      if (chosen) break
    } catch (e) { console.log('  búsqueda falló:', e.message) }
  }
  if (!chosen) continue
  try {
    const file = await download(chosen, r.id)
    photos[r.id] = { file, credit: `${chosen.artist || 'Autor desconocido'} / Wikimedia Commons`, license: chosen.lic, sourceUrl: chosen.page, original: chosen.title }
    writeFileSync(photosFile, JSON.stringify(photos, null, 1))
    console.log(`  ✔ ${file}`)
  } catch (e) { console.log('  ✘', e.message) }
}
console.log(`\nFotografías: ${Object.keys(photos).length}/${lib.length}`)
