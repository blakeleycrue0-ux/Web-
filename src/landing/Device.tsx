import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'

interface DeviceMeta { src: string; w: number; h: number; quad: [number, number][] }
const BASE = `${import.meta.env.BASE_URL}landing/devices`
const cache = new Map<string, Promise<DeviceMeta | null>>()
const load = (name: string) => { if (!cache.has(name)) cache.set(name, fetch(`${BASE}/${name}.json`, { cache: 'no-cache' }).then((r) => (r.ok && (r.headers.get('content-type') ?? '').includes('json') ? r.json() : null)).catch(() => null)); return cache.get(name)! }

/** Homografía que lleva el rectángulo (0,0)-(w,h) a un cuadrilátero cualquiera, como matrix3d de CSS. */
export function quadMatrix(w: number, h: number, q: [number, number][]) {
  const src = [[0, 0], [w, 0], [w, h], [0, h]]
  const A: number[][] = []; const b: number[] = []
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i], [u, v] = q[i]
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u)
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v)
  }
  for (let i = 0; i < 8; i++) { // eliminación gaussiana
    let m = i; for (let r = i + 1; r < 8; r++) if (Math.abs(A[r][i]) > Math.abs(A[m][i])) m = r
    ;[A[i], A[m]] = [A[m], A[i]]; [b[i], b[m]] = [b[m], b[i]]
    for (let r = i + 1; r < 8; r++) { const f = A[r][i] / A[i][i]; for (let c = i; c < 8; c++) A[r][c] -= f * A[i][c]; b[r] -= f * b[i] }
  }
  const h8 = new Array(8).fill(0)
  for (let i = 7; i >= 0; i--) { let s = b[i]; for (let c = i + 1; c < 8; c++) s -= A[i][c] * h8[c]; h8[i] = s / A[i][i] }
  const [a, bb, c, d, e, f, g, hh] = h8
  return `matrix3d(${a},${d},0,${g},${bb},${e},0,${hh},0,0,1,0,${c},${f},0,1)`
}

/**
 * Móvil fotorrealista (imagen real con la pantalla transparente) y, por detrás, la captura real de la app
 * deformada en perspectiva hasta encajar en la pantalla. Si falta el recurso, no se dibuja ningún marco falso:
 * se muestra la captura sola.
 */
export function Device({ name = 'phoneA', children, style, className = '', screenW = 390, screenH = 844 }: { name?: string; children: ReactNode; style?: CSSProperties; className?: string; screenW?: number; screenH?: number }) {
  const [m, setM] = useState<DeviceMeta | null | undefined>(undefined)
  const box = useRef<HTMLDivElement>(null)
  const [k, setK] = useState(0) // px de pantalla por px de imagen
  useEffect(() => { let live = true; load(name).then((v) => live && setM(v)); return () => { live = false } }, [name])
  useLayoutEffect(() => {
    const el = box.current; if (!el || !m) return
    const f = () => setK(el.clientWidth / m.w)
    f(); const ro = new ResizeObserver(f); ro.observe(el); return () => ro.disconnect()
  }, [m])
  if (m === undefined) return <div className={`dev-load ${className}`} style={style} />
  if (!m) return <div className={`dev-flat ${className}`} style={style}>{children}</div>
  const q = m.quad.map(([x, y]) => [x * k, y * k]) as [number, number][]
  return (
    <div ref={box} className={`dev ${className}`} style={{ ...style, aspectRatio: `${m.w} / ${m.h}` }}>
      {k > 0 && <div className="dev-screen" style={{ width: screenW, height: screenH, transform: quadMatrix(screenW, screenH, q) }}>{children}</div>}
      <img className="dev-frame" src={`${BASE}/${m.src}`} alt="" draggable={false} />
    </div>
  )
}
