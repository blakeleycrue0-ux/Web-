// Capturas REALES de la aplicación para la landing (public/landing/screens/*.jpg).
// Requiere `npm run dev` (5173). Siembra un estado de ejemplo (favoritas, colecciones, sesión de cocina)
// y recorre las pantallas con un navegador real. node scripts/landing-screens.mjs
import { createRequire } from 'node:module'
import { readFileSync, mkdirSync } from 'node:fs'
const require = createRequire(import.meta.url)
let chromium
try { ({ chromium } = require('playwright')) } catch { ({ chromium } = require('/usr/lib/node_modules/playwright')) }
const lib = JSON.parse(readFileSync('src/data/library.json', 'utf8'))
const has = new Set(lib.filter((r) => r.photo).map((r) => r.id))
const pick = (ids, n = 99) => ids.filter((i) => has.has(i)).slice(0, n)
const pool = lib.filter((r) => r.photo).map((r) => r.id)
const fav = [...new Set([...pick(['paella-de-marisco', 'tarta-tatin', 'risotto-de-setas', 'shakshuka', 'brioche', 'moussaka']), ...pool])].slice(0, 6)
const cookId = pick(['croquetas-de-jamon', 'tortilla-de-patatas', 'ratatouille']).concat(pool)[0]
const recId = pick(['tortilla-de-patatas', 'paella-de-marisco', 'moussaka']).concat(pool)[0]
const state = {
  favorites: fav, saved: fav.map((id, i) => ({ id, at: Date.now() - i * 1000 })),
  collections: [{ id: 'c1', name: 'Cenas de fin de semana', recipeIds: fav.slice(0, 3) }, { id: 'c2', name: 'Para cocinar entre semana', recipeIds: fav.slice(3, 5) }, { id: 'c3', name: 'Para regalar', recipeIds: fav.slice(2, 3) }],
  mine: [], sessions: [{ recipeId: cookId, step: 2, servings: lib.find((r) => r.id === cookId).servings, startedAt: Date.now(), checked: [] }],
  conversations: [], prepared: {}, servings: {}, prices: { 'tortilla-de-patatas': { Patatas: 1.4, 'Aceite de oliva virgen extra': 7.5, Huevos: 3.2 } }, recent: fav.slice(0, 4),
}
const out = 'public/landing/screens'; mkdirSync(out, { recursive: true })
const b = await chromium.launch()
const mk = async (w, h, dsf) => { const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dsf, isMobile: w < 600, hasTouch: w < 600 }); await c.addInitScript((s) => localStorage.setItem('gastro-state-v1', JSON.stringify(s)), state); return c.newPage() }
const go = async (p, url, wait = 900) => { await p.goto('http://127.0.0.1:5173' + url, { waitUntil: 'networkidle' }); await p.waitForTimeout(wait) }
const shot = async (p, name) => { await p.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 84 }); console.log('·', name) }

const m = await mk(390, 844, 2)
await go(m, '/app'); await shot(m, 'home')
await go(m, `/app/receta/${recId}`); await shot(m, 'recipe')
await go(m, '/app/explorar?ing=tomate'); await shot(m, 'explore')
await go(m, '/app/mis-recetas'); await m.getByRole('tab', { name: /Favoritas/ }).click(); await m.waitForTimeout(500); await shot(m, 'favoritos')
await m.getByRole('tab', { name: /Colecciones/ }).click(); await m.waitForTimeout(300); await m.locator('.col-name').first().click(); await m.waitForTimeout(500); await shot(m, 'colecciones')
// modo cocina: pasos 1..4, con el temporizador del paso en marcha
await go(m, `/app/cocinar/${cookId}`)
const stepsWithTimer = []
for (let i = 0; i < 4; i++) {
  if (i > 0) { await m.getByRole('button', { name: /Siguiente/ }).click(); await m.waitForTimeout(450) }
  if (await m.locator('.ck-timer button.solid').count()) { await m.locator('.ck-timer button.solid').click(); await m.waitForTimeout(1100) }
  await shot(m, `cook${i + 1}`)
}
// escritorio: herramientas y ficha
const d = await mk(1100, 800, 2)
await go(d, '/app/ficha/tortilla-de-patatas'); await d.fill('input[aria-label="Precio por kilo de Huevos"]', '3,2').catch(() => {}); await d.waitForTimeout(300); await shot(d, 'ficha')
await go(d, '/app/herramientas/conversor'); await shot(d, 'conversor')
await go(d, '/app/herramientas/temporizadores'); for (const l of ['Huevo duro', 'Pasta', 'Reposo carne']) await d.getByRole('button', { name: new RegExp(l) }).click(); await d.waitForTimeout(1300); await shot(d, 'temporizadores')
await go(d, '/app/herramientas/costes'); await shot(d, 'costes')
await b.close(); console.log('Hecho. Revisa las capturas antes de publicar.')
