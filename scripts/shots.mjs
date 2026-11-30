// Capturas del navegador real: node scripts/shots.mjs <ruta> <ancho>x<alto> <salida.png> [fullpage]
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
let chromium
try { ({ chromium } = require('playwright')) } catch { ({ chromium } = require('/usr/lib/node_modules/playwright')) }
const [route = '/', size = '1440x900', out = 'shots/out.png', full = ''] = process.argv.slice(2)
const [w, h] = size.split('x').map(Number)
const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 })
const page = await ctx.newPage()
const errors = []
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errors.push(`${m.type()}: ${m.text()}`) })
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
await page.goto(`http://127.0.0.1:5173${route}`, { waitUntil: 'networkidle' })
await page.waitForTimeout(900)
await page.screenshot({ path: out, fullPage: full === 'full' })
console.log(errors.length ? errors.join('\n') : 'sin errores de consola')
await browser.close()
