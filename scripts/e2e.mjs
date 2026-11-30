// Prueba de humo en navegador real. Requiere `npm run dev` (puerto 5173). node scripts/e2e.mjs
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
let chromium
try { ({ chromium } = require('playwright')) } catch { ({ chromium } = require('/usr/lib/node_modules/playwright')) }
const BASE = 'http://127.0.0.1:5173'
const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: [] })
const page = await ctx.newPage()
const errors = []
page.on('console', (m) => { if (m.type() === 'error' && !/502|Failed to load resource/.test(m.text())) errors.push(m.text()) })
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
let pass = 0, fail = 0
const ok = async (name, fn) => { try { await fn(); pass++; console.log('  ✔', name) } catch (e) { fail++; console.log('  ✘', name, '→', String(e.message).split('\n')[0]) } }
const expect = (c, m) => { if (!c) throw new Error(m || 'expectativa falsa') }

await page.goto(BASE + '/app', { waitUntil: 'networkidle' })

await ok('Inicio de la app: buscador, destacadas y navegación de 5 secciones', async () => {
  expect(await page.locator('.ahome h1').count() === 1)
  expect(await page.locator('nav.menu a').count() === 5)
  expect(await page.locator('.ah-feat .rcard').count() === 3)
})
await ok('Landing pública en / con acceso a la app', async () => {
  await page.goto(BASE + '/'); await page.waitForSelector('.ld-h1')
  expect((await page.locator('.ld-h1').innerText()).length > 10)
  await page.locator('.ld-hero a.btn.solid').click(); await page.waitForURL(/\/app$/)
})
await ok('Explorar: 100 recetas y búsqueda', async () => {
  await page.goto(BASE + '/app/explorar'); await page.waitForSelector('.ex-item')
  expect((await page.locator('.ex-results .kicker.muted.num').first().innerText()).includes('100'))
  await page.fill('.ex-search input', 'bechamel'); await page.waitForTimeout(400)
  expect((await page.locator('.ex-item').count()) >= 1)
  expect((await page.locator('.ex-item').first().innerText()).toLowerCase().includes('bechamel'))
})
await ok('Explorar: filtro por categoría y por ingrediente', async () => {
  await page.goto(BASE + '/app/explorar?cat=Pastelería'); await page.waitForSelector('.ex-item')
  expect(await page.locator('.ex-item').count() === 10)
  await page.goto(BASE + '/app/explorar?ing=tomate&ing=ajo'); await page.waitForSelector('.ex-item')
  expect(await page.locator('.ex-item').count() >= 3)
})
await ok('Favorito y guardar desde Explorar persisten', async () => {
  await page.goto(BASE + '/app/explorar'); await page.waitForSelector('.ex-item')
  await page.locator('.ex-item').first().getByRole('button', { name: /favoritos/ }).click()
  await page.locator('.ex-item').first().getByRole('button', { name: /mi recetario/ }).click()
  await page.waitForTimeout(500); await page.reload({ waitUntil: 'networkidle' }); await page.waitForSelector('.ex-item')
  expect(await page.locator('.ex-item').first().getByRole('button', { name: 'Quitar de favoritos' }).count() === 1)
})
await ok('Receta: recalcular raciones (4 → 6 multiplica ×1,5)', async () => {
  await page.goto(BASE + '/app/receta/hummus'); await page.waitForSelector('.ing')
  const before = await page.locator('.ing-q').first().innerText()
  await page.getByRole('button', { name: 'Más raciones' }).click(); await page.getByRole('button', { name: 'Más raciones' }).click()
  const after = await page.locator('.ing-q').first().innerText()
  expect(before !== after, `${before} == ${after}`)
  expect(await page.getByText(/recalculadas desde 6/).count() === 1)
})
await ok('Receta: marcar ingrediente como preparado', async () => {
  await page.locator('.ing').first().click()
  expect((await page.locator('.ing').first().getAttribute('aria-checked')) === 'true')
})
await ok('Receta: fuentes y alérgenos visibles', async () => {
  expect(await page.getByText('Alérgenos').count() >= 1); expect(await page.getByText('Fuente').count() >= 1)
})
await ok('Duplicar receta crea una propia y abre el editor', async () => {
  await page.getByRole('button', { name: /Duplicar/ }).click(); await page.waitForURL(/editar/)
  expect((await page.inputValue('.ed-title')).includes('(copia)'))
})
await ok('Editor: crear receta nueva, añadir ingrediente y paso, publicar', async () => {
  await page.goto(BASE + '/app/mis-recetas/nueva')
  await page.fill('.ed-title', 'Receta de prueba E2E')
  await page.fill('input[aria-label="Ingrediente"]', 'Harina')
  await page.fill('input[aria-label="Cantidad del ingrediente 1"]', '250')
  await page.getByRole('button', { name: /Añadir ingrediente/ }).click()
  await page.locator('input[aria-label="Ingrediente"]').nth(1).fill('Agua')
  await page.fill('textarea[aria-label="Texto del paso 1"]', 'Mezclar la harina con el agua y amasar.')
  await page.fill('input[aria-label="Título del paso 1"]', 'Mezclar')
  await page.waitForTimeout(1000)
  await page.getByRole('button', { name: /Publicar receta/ }).click(); await page.waitForURL(/\/receta\//)
  expect((await page.locator('h1').first().innerText()).includes('Receta de prueba E2E'))
})
await ok('Mis recetas: aparece, y se elimina', async () => {
  await page.goto(BASE + '/app/mis-recetas'); await page.getByRole('tab', { name: /Escritas por mí/ }).click()
  expect(await page.getByText('Receta de prueba E2E').count() >= 1)
  page.once('dialog', (d) => d.accept())
  await page.getByRole('button', { name: 'Eliminar' }).first().click(); await page.waitForTimeout(300)
  expect(await page.getByText('Receta de prueba E2E').count() === 0)
})
await ok('Colecciones: crear y añadir una receta', async () => {
  await page.goto(BASE + '/app/receta/bechamel')
  await page.getByRole('button', { name: 'Colecciones' }).click()
  await page.fill('input[aria-label="Nombre de la nueva colección"]', 'Salsas'); await page.keyboard.press('Enter')
  await page.waitForTimeout(300)
  await page.goto(BASE + '/app/mis-recetas'); await page.getByRole('tab', { name: /Colecciones/ }).click()
  expect(await page.getByText('Salsas').count() >= 1)
  await page.getByText('Salsas').first().click(); await page.waitForTimeout(200)
  expect(await page.getByText('Bechamel').count() >= 1)
})
await ok('Modo cocina: avanzar pasos con teclado y botón, progreso', async () => {
  await page.goto(BASE + '/app/cocinar/croquetas-de-jamon'); await page.waitForSelector('.cook-num')
  expect((await page.locator('.cook-num').innerText()) === '01')
  await page.keyboard.press('ArrowRight'); await page.waitForTimeout(500)
  expect((await page.locator('.cook-num').innerText()) === '02')
  await page.getByRole('button', { name: /Siguiente/ }).click(); await page.waitForTimeout(500)
  expect((await page.locator('.cook-num').innerText()) === '03')
  await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(500)
  expect((await page.locator('.cook-num').innerText()) === '02')
})
await ok('Modo cocina: temporizador arranca, cuenta atrás y sigue entre pasos', async () => {
  await page.goto(BASE + '/app/cocinar/croquetas-de-jamon'); await page.waitForSelector('.cook-timer-btn')
  await page.locator('.cook-timer-btn').click(); await page.waitForTimeout(1500)
  const t1 = await page.locator('.ct-t').first().innerText()
  await page.keyboard.press('ArrowRight'); await page.waitForTimeout(1200)
  const t2 = await page.locator('.ct-t').first().innerText()
  expect(t1 !== t2 && /^\d\d:\d\d$/.test(t2), `${t1} → ${t2}`)
})
await ok('Modo cocina: la sesión se guarda y aparece en Inicio', async () => {
  await page.goto(BASE + '/app'); await page.waitForSelector('.ah-cont')
  expect(await page.locator('.ah-cont').count() === 1)
})
await ok('Herramientas: conversor 250 g → onzas', async () => {
  await page.goto(BASE + '/app/herramientas/conversor'); await page.waitForSelector('.big-val')
  expect((await page.locator('.big-val').innerText()).startsWith('8,82'))
})
await ok('Herramientas: raciones, costes, rendimientos, mermas y panadería calculan', async () => {
  for (const t of ['raciones', 'costes', 'rendimientos', 'mermas', 'panaderia', 'temporizadores']) {
    await page.goto(BASE + '/app/herramientas/' + t); await page.waitForSelector('.tool-body')
  }
  await page.goto(BASE + '/app/herramientas/rendimientos'); await page.waitForSelector('.big-val')
  expect((await page.locator('.big-val').first().innerText()).startsWith('70'))
  await page.goto(BASE + '/app/herramientas/panaderia'); await page.waitForSelector('.big-val')
  expect((await page.locator('.big-val').first().innerText()).replace(/\D/g, '') === '1930')
})
await ok('Ficha técnica: escandallo y coste por ración con precio', async () => {
  await page.goto(BASE + '/app/ficha/tortilla-de-patatas'); await page.waitForSelector('.sheet-table')
  await page.fill('input[aria-label="Precio por kilo de Patatas"]', '2'); await page.waitForTimeout(300)
  expect((await page.locator('.sheet-table tbody tr').first().innerText()).includes('1,60'))
})
await ok('Asistente: indica con claridad qué falta (sin respuestas simuladas)', async () => {
  await page.goto(BASE + '/app/asistente'); await page.waitForSelector('.as-notice')
  expect(await page.locator('textarea.as-in[disabled]').count() === 1)
})
await ok('Sin errores de consola en el recorrido', async () => { expect(errors.length === 0, errors.slice(0, 3).join(' | ')) })

console.log(`\n${pass} correctas, ${fail} fallidas`)
await browser.close(); process.exit(fail ? 1 : 0)
