import { useEffect, useRef, useState } from 'react'
import { useMotionValueEvent, type MotionValue } from 'motion/react'

export interface HeroManifest { d: { count: number; w: number; h: number }; m: { count: number; w: number; h: number } }
const BASE = `${import.meta.env.BASE_URL}landing/hero`

/** Carga el manifiesto si existe (si no hay secuencia real, la landing usa su alternativa fotográfica). */
export function useHeroManifest() {
  const [m, setM] = useState<HeroManifest | null | undefined>(undefined)
  useEffect(() => {
    let live = true
    fetch(`${BASE}/manifest.json`, { cache: 'no-cache' })
      .then((r) => (r.ok && (r.headers.get('content-type') ?? '').includes('json') ? r.json() : null))
      .then((j) => live && setM(j && j.d?.count ? j : null)).catch(() => live && setM(null))
    return () => { live = false }
  }, [])
  return m
}

/**
 * Secuencia de fotogramas sobre <canvas>, dirigida por un MotionValue 0..1.
 * Carga progresiva: primero un fotograma cada ~8 (para poder hacer scroll de inmediato), luego el resto en reposo.
 * Ligera en iPhone (WebP, sin <video>), con variante móvil y sin trabajo si no cambia el fotograma.
 */
export function HeroSequence({ progress, manifest, mobile, onReady }: { progress: MotionValue<number>; manifest: HeroManifest; mobile: boolean; onReady?: () => void }) {
  const cv = useRef<HTMLCanvasElement>(null)
  const set = mobile ? manifest.m : manifest.d
  const dir = mobile ? 'm' : 'd'
  const imgs = useRef<(HTMLImageElement | null)[]>([])
  const cur = useRef(-1)
  const [loaded, setLoaded] = useState(0)

  const draw = (i: number) => {
    const c = cv.current; if (!c) return
    // el fotograma disponible más cercano
    let k = i; for (let d = 0; d < set.count; d++) { const a = imgs.current[i - d], b = imgs.current[i + d]; if (a?.complete && a.naturalWidth) { k = i - d; break } if (b?.complete && b.naturalWidth) { k = i + d; break } }
    const img = imgs.current[k]; if (!img || !img.complete || !img.naturalWidth || k === cur.current) return
    cur.current = k
    const ctx = c.getContext('2d'); if (!ctx) return
    const cw = c.width, ch = c.height, s = Math.max(cw / img.naturalWidth, ch / img.naturalHeight)
    ctx.drawImage(img, (cw - img.naturalWidth * s) / 2, (ch - img.naturalHeight * s) / 2, img.naturalWidth * s, img.naturalHeight * s)
  }
  const frameAt = (v: number) => Math.min(set.count - 1, Math.max(0, Math.round(v * (set.count - 1))))

  useEffect(() => {
    const c = cv.current; if (!c) return
    const resize = () => { const r = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2); c.width = Math.round(c.clientWidth * r); c.height = Math.round(c.clientHeight * r); cur.current = -1; draw(frameAt(progress.get())) }
    resize(); window.addEventListener('resize', resize)
    imgs.current = new Array(set.count).fill(null)
    let dead = false, n = 0
    const load = (i: number) => new Promise<void>((res) => {
      if (imgs.current[i]) return res()
      const im = new Image(); im.decoding = 'async'; im.src = `${BASE}/${dir}/f${String(i + 1).padStart(4, '0')}.webp`
      im.onload = () => { if (dead) return; imgs.current[i] = im; n++; setLoaded(n); if (i === 0 || n === 1) { draw(frameAt(progress.get())); onReady?.() } res() }
      im.onerror = () => res()
    })
    ;(async () => {
      const coarse = [...Array(Math.ceil(set.count / 8))].map((_, k) => k * 8).concat(set.count - 1)
      for (const i of coarse) { if (dead) return; await load(i) }
      const rest = [...Array(set.count).keys()].filter((i) => !coarse.includes(i))
      const idle = (window as unknown as { requestIdleCallback?: (f: () => void) => void }).requestIdleCallback ?? ((f: () => void) => setTimeout(f, 30))
      for (let j = 0; j < rest.length; j += 4) { if (dead) return; await Promise.all(rest.slice(j, j + 4).map(load)); await new Promise<void>((r) => idle(() => r())) }
    })()
    return () => { dead = true; window.removeEventListener('resize', resize) }
  }, [dir, set.count]) // eslint-disable-line react-hooks/exhaustive-deps

  useMotionValueEvent(progress, 'change', (v) => requestAnimationFrame(() => draw(frameAt(v))))
  return (<><canvas ref={cv} className="ld2-canvas" aria-hidden="true" /><span className="sr" aria-live="polite">{loaded < set.count ? '' : ''}</span></>)
}
