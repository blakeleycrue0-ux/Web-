#!/usr/bin/env node
/**
 * Convierte un vídeo en la secuencia de fotogramas que usa el hero de la landing
 * (se reproduce con el scroll sobre un <canvas>; iOS Safari no permite hacer «scrub» fiable de <video>).
 *
 *   node scripts/hero-frames.mjs <video.mp4> [--frames 120] [--w 1600] [--mw 780] [--quality 72]
 *
 * Genera public/landing/hero/{d,m}/f0001.webp… y public/landing/hero/manifest.json.
 * Requiere ffmpeg. Escritorio: 1600 px de ancho; móvil: 780 px y la mitad de fotogramas.
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync, readdirSync, statSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > -1 ? process.argv[i + 1] : d }
const input = process.argv[2]
if (!input || input.startsWith('--')) { console.error('Uso: node scripts/hero-frames.mjs <video.mp4> [--frames 120] [--w 1600] [--mw 780] [--quality 72]'); process.exit(1) }
const N = Number(arg('--frames', 120)), W = Number(arg('--w', 1600)), MW = Number(arg('--mw', 780)), Q = Number(arg('--quality', 72))

const probe = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,duration:format=duration', '-of', 'json', input]).toString())
const dur = Number(probe.streams[0].duration || probe.format.duration)
const vw = probe.streams[0].width, vh = probe.streams[0].height
console.log(`Vídeo ${vw}×${vh}, ${dur.toFixed(1)} s → ${N} fotogramas`)

const out = join(root, 'public/landing/hero')
rmSync(out, { recursive: true, force: true })
const variants = [['d', W, N], ['m', MW, Math.max(24, Math.round(N / 2))]]
const meta = {}
for (const [k, w, n] of variants) {
  const dir = join(out, k); mkdirSync(dir, { recursive: true })
  const fps = n / dur
  const h = Math.round((w * vh) / vw / 2) * 2
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', input, '-vf', `fps=${fps},scale=${w}:${h}:flags=lanczos`, '-c:v', 'libwebp', '-quality', String(Q), '-compression_level', '6', join(dir, 'f%04d.webp')])
  const files = readdirSync(dir).filter((f) => f.endsWith('.webp'))
  const bytes = files.reduce((a, f) => a + statSync(join(dir, f)).size, 0)
  meta[k] = { count: files.length, w, h, bytes }
  console.log(`  ${k}: ${files.length} fotogramas ${w}×${h}, ${(bytes / 1e6).toFixed(1)} MB`)
}
writeFileSync(join(out, 'manifest.json'), JSON.stringify({ ...meta, duration: dur, source: 'vídeo suministrado', createdAt: new Date().toISOString() }, null, 1))
console.log('Escrito public/landing/hero/manifest.json')
