#!/usr/bin/env node
/**
 * Prepara un móvil fotorrealista (PNG con alfa o sobre fondo liso) con la pantalla en verde croma para la landing.
 *   node scripts/device-prep.mjs <entrada.png> <nombre> [--max 1400]
 * - Hace transparente la pantalla verde y limpia el reflejo verde de los bordes.
 * - Detecta las 4 esquinas de la pantalla EN PERSPECTIVA (arriba-izq., arriba-der., abajo-der., abajo-izq.).
 * - Escribe public/landing/devices/<nombre>.png y <nombre>.json; el componente <Device> deforma la captura real
 *   de la app hasta encajar en ese cuadrilátero (matrix3d), por detrás del marco y el cristal.
 */
import sharp from 'sharp'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const [input, name = 'iphone'] = process.argv.slice(2)
if (!input) { console.error('Uso: node scripts/device-prep.mjs <entrada.png> <nombre> [--max 1400]'); process.exit(1) }
const mi = process.argv.indexOf('--max'); const MAX = mi > -1 ? Number(process.argv[mi + 1]) : 1400
const { data, info } = await sharp(input).ensureAlpha().resize({ width: MAX, height: MAX, fit: 'inside', withoutEnlargement: true }).raw().toBuffer({ resolveWithObject: true })
const { width: W, height: H } = info
const greenness = (o) => data[o + 1] - Math.max(data[o], data[o + 2])
let n = 0
const pts = { tl: null, tr: null, br: null, bl: null }; let tlv = Infinity, trv = -Infinity, brv = -Infinity, blv = Infinity
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const o = (y * W + x) * 4; if (data[o + 3] < 10) continue
  const g = greenness(o)
  if (g > 70 && data[o + 1] > 140) {
    data[o + 3] = 0; n++
    const s = x + y, d = x - y
    if (s < tlv) { tlv = s; pts.tl = [x, y] } if (s > brv) { brv = s; pts.br = [x, y] }
    if (d > trv) { trv = d; pts.tr = [x, y] } if (d < blv) { blv = d; pts.bl = [x, y] }
  } else if (g > 25) { // limpieza del reflejo verde en el borde
    const t = Math.min(1, (g - 25) / 45); data[o + 3] = Math.round(data[o + 3] * (1 - 0.85 * t)); data[o + 1] = Math.min(data[o + 1], Math.max(data[o], data[o + 2]))
  }
}
if (n < W * H * 0.04 || !pts.tl) { console.error(`No se encontró la pantalla verde (píxeles: ${n}). El mockup debe tener la pantalla en #00FF00 plano.`); process.exit(2) }
const out = join(root, 'public/landing/devices'); mkdirSync(out, { recursive: true })
await sharp(data, { raw: { width: W, height: H, channels: 4 } }).png({ compressionLevel: 9 }).toFile(join(out, `${name}.png`))
const quad = [pts.tl, pts.tr, pts.br, pts.bl]
writeFileSync(join(out, `${name}.json`), JSON.stringify({ src: `${name}.png`, w: W, h: H, quad }, null, 1))
console.log(`${name}: ${W}×${H}, pantalla ${n} px, esquinas ${JSON.stringify(quad)}`)
