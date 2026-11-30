#!/usr/bin/env node
/**
 * Prepara un mockup fotorrealista de iPhone para la landing.
 *   node scripts/device-prep.mjs <mockup.png|jpg> [--key 00ff00]
 * El mockup debe mostrar la pantalla en un color plano (por defecto verde croma #00FF00) y, si es posible, fondo liso.
 * Calcula la posición de la pantalla, la deja transparente (para colocar detrás la captura real de la app),
 * recorta el dispositivo y escribe public/landing/devices/iphone.png + iphone.json.
 */
import sharp from 'sharp'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const input = process.argv[2]
if (!input) { console.error('Uso: node scripts/device-prep.mjs <mockup> [--key 00ff00]'); process.exit(1) }
const ki = process.argv.indexOf('--key'); const key = (ki > -1 ? process.argv[ki + 1] : '00ff00').replace('#', '')
const [kr, kg, kb] = [0, 2, 4].map((i) => parseInt(key.slice(i, i + 2), 16))
const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
const { width: W, height: H } = info
let minX = W, minY = H, maxX = 0, maxY = 0, count = 0
const tol = 60
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const o = (y * W + x) * 4
  if (Math.abs(data[o] - kr) < tol && Math.abs(data[o + 1] - kg) < tol && Math.abs(data[o + 2] - kb) < tol) {
    data[o + 3] = 0; count++; if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y
  }
}
if (count < W * H * 0.05) { console.error(`No se encontró la pantalla en #${key} (píxeles: ${count}). Revisa el color de croma.`); process.exit(2) }
const out = join(root, 'public/landing/devices'); mkdirSync(out, { recursive: true })
await sharp(data, { raw: { width: W, height: H, channels: 4 } }).png({ compressionLevel: 9 }).toFile(join(out, 'iphone.png'))
const pct = (v, t) => +((v / t) * 100).toFixed(3)
writeFileSync(join(out, 'iphone.json'), JSON.stringify({ src: 'iphone.png', w: W, h: H, screen: { x: pct(minX, W), y: pct(minY, H), w: pct(maxX - minX + 1, W), h: pct(maxY - minY + 1, H) } }, null, 1))
console.log(`Pantalla en ${minX},${minY} ${maxX - minX + 1}×${maxY - minY + 1} de ${W}×${H}. Escrito public/landing/devices/iphone.{png,json}`)
