// Capturas de la landing a distintos puntos de scroll: node scripts/scroll-shots.mjs <ancho>x<alto> <prefijo> <y1,y2,...en viewports>
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
let chromium
try { ({ chromium } = require('playwright')) } catch { ({ chromium } = require('/usr/lib/node_modules/playwright')) }
const [size = '1440x900', prefix = 'shots/ld', ys = '0.6,1.8'] = process.argv.slice(2)
const [w, h] = size.split('x').map(Number)
const b = await chromium.launch(); const page = await (await b.newContext({ viewport: { width: w, height: h } })).newPage()
const errs = []; page.on('console', (m) => m.type() === 'error' && errs.push(m.text())); page.on('pageerror', (e) => errs.push(e.message))
await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' })
const total = await page.evaluate(() => document.documentElement.scrollHeight)
console.log('altura total', total, '= ', (total / h).toFixed(1), 'pantallas')
for (const y of ys.split(',')) {
  await page.evaluate((v) => window.scrollTo(0, v), Number(y) * h); await page.waitForTimeout(700)
  await page.screenshot({ path: `${prefix}-${y}.png` }); console.log('captura', y)
}
console.log(errs.length ? 'ERRORES: ' + errs.join(' | ') : 'sin errores')
await b.close()
