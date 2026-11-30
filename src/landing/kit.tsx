import { useEffect, useRef, useState, type RefObject } from 'react'
import { useMotionValueEvent, useReducedMotion, useScroll, useTransform, type MotionValue } from 'motion/react'
import { library } from '../data'
import type { Recipe } from '../types'

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
/** Progreso local 0..1 de un tramo [a,b] dentro del progreso global p. */
export const seg = (p: number, a: number, b: number) => clamp((p - a) / (b - a))
export const ease = (t: number) => 1 - Math.pow(1 - t, 3)
export const mix = (a: number, b: number, t: number) => a + (b - a) * t

/** Progreso (0..1) de una escena «pegajosa»: 0 cuando su parte superior llega arriba, 1 cuando termina. */
export function useSceneProgress(ref: RefObject<HTMLElement | null>) {
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  return { p: scrollYProgress, reduce: !!reduce }
}

/** Valor de React que cambia solo al cruzar umbrales (evita re-renderizar en cada fotograma). */
export function useStage(p: MotionValue<number>, steps: number, reduce = false) {
  const [s, setS] = useState(reduce ? steps - 1 : 0)
  useMotionValueEvent(p, 'change', (v) => { const n = Math.min(steps - 1, Math.floor(v * steps)); setS((o) => (o === n ? o : n)) })
  return s
}

/** Texto que se «escribe» según el progreso. */
export function useTyped(p: MotionValue<number>, text: string, a: number, b: number, reduce = false) {
  const [n, setN] = useState(reduce ? text.length : 0)
  useMotionValueEvent(p, 'change', (v) => { const k = Math.round(seg(v, a, b) * text.length); setN((o) => (o === k ? o : k)) })
  return text.slice(0, n)
}

export function useIsMobile() {
  const [m, setM] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 820px)').matches)
  useEffect(() => { const q = window.matchMedia('(max-width: 820px)'); const f = () => setM(q.matches); q.addEventListener('change', f); return () => q.removeEventListener('change', f) }, [])
  return m
}

const byId = new Map(library.map((r) => [r.id, r]))
export const recipeById = (id: string) => byId.get(id) as Recipe | undefined

/** Recetas con fotografía, para componer imágenes reales (nunca la foto de otro plato). */
export const withPhoto = (ids: string[]) => ids.map((i) => byId.get(i)).filter((r): r is Recipe => !!r && !!r.photo)
export const photoUrl = (r: Recipe) => `${import.meta.env.BASE_URL}photos/${r.photo!.file}`

export function useInView<T extends HTMLElement>(margin = '-20% 0px') {
  const ref = useRef<T>(null); const [v, setV] = useState(false)
  useEffect(() => { const el = ref.current; if (!el) return; const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setV(true); io.disconnect() } }, { rootMargin: margin }); io.observe(el); return () => io.disconnect() }, [margin])
  return [ref, v] as const
}

export { useTransform }

/** Recetas con fotografía real (la landing nunca muestra huecos «pendientes»). */
export const photoRecipes = (ids?: string[]): Recipe[] => (ids ? withPhoto(ids) : library.filter((r) => r.photo))
export const SCREENS = `${import.meta.env.BASE_URL}landing/screens`
export const screen = (n: string) => `${SCREENS}/${n}.jpg`

/** Progreso 0..1 de la ventana de un elemento que cruza el viewport (para efectos de profundidad sin fijar la escena). */
export function useFlow(ref: RefObject<HTMLElement | null>) {
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  return { p: scrollYProgress, reduce: !!reduce }
}
