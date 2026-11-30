import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { motion, useMotionValue, useSpring, useTransform } from 'motion/react'
import { IconArrow } from '../components/Icons'
import { Photo } from '../components/Photo'
import { recipeById, useSceneProgress, useIsMobile, seg } from './kit'
import type { Recipe } from '../types'

// Platos «flotantes»: cada uno con su profundidad (más profundo = se mueve y gira más).
const FLOATERS: { id: string; x: number; y: number; w: number; d: number; r: number }[] = [
  { id: 'paella-de-marisco', x: 4, y: 14, w: 17, d: 0.9, r: -8 },
  { id: 'gazpacho-andaluz', x: 19, y: 66, w: 11, d: 0.45, r: 6 },
  { id: 'tortilla-de-patatas', x: 29, y: 8, w: 9, d: 0.3, r: 12 },
  { id: 'brownie', x: 83, y: 12, w: 14, d: 0.8, r: 10 },
  { id: 'risotto-de-setas', x: 73, y: 62, w: 17, d: 1, r: -6 },
  { id: 'ceviche-peruano', x: 62, y: 5, w: 8, d: 0.35, r: -14 },
  { id: 'croquetas-de-jamon', x: 6, y: 52, w: 12, d: 0.6, r: 14 },
  { id: 'pizza-napolitana', x: 56, y: 78, w: 9, d: 0.4, r: 8 },
]

function Floater({ r, spec, mx, my, p, mobile }: { r: Recipe; spec: (typeof FLOATERS)[number]; mx: ReturnType<typeof useSpring>; my: ReturnType<typeof useSpring>; p: ReturnType<typeof useSceneProgress>['p']; mobile: boolean }) {
  const k = mobile ? 0.5 : 1
  const x = useTransform(mx, (v) => v * spec.d * 46 * k)
  const yP = useTransform(p, [0, 1], [0, -spec.d * 320 * k])
  const yM = useTransform(my, (v) => v * spec.d * 30 * k)
  const y = useTransform([yP, yM], ([a, b]: number[]) => a + b)
  const rot = useTransform(p, [0, 1], [spec.r, spec.r + spec.d * 70 * Math.sign(spec.r)])
  const scale = useTransform(p, [0, 1], [1, 1 + spec.d * 0.55])
  return (
    <motion.div className="ld-floater" style={{ left: `${spec.x}%`, top: `${spec.y}%`, width: `${spec.w}vw`, x, y, rotate: rot, scale, zIndex: Math.round(spec.d * 10) }}>
      <Photo recipe={r} ratio="1 / 1" className="ld-plateimg" priority />
    </motion.div>
  )
}

export function Hero() {
  const ref = useRef<HTMLElement>(null)
  const { p, reduce } = useSceneProgress(ref)
  const mobile = useIsMobile()
  const mx = useSpring(useMotionValue(0), { stiffness: 60, damping: 18 })
  const my = useSpring(useMotionValue(0), { stiffness: 60, damping: 18 })
  useEffect(() => {
    if (reduce || mobile) return
    const f = (e: PointerEvent) => { mx.set(e.clientX / window.innerWidth - 0.5); my.set(e.clientY / window.innerHeight - 0.5) }
    window.addEventListener('pointermove', f); return () => window.removeEventListener('pointermove', f)
  }, [mx, my, reduce, mobile])

  const items = FLOATERS.map((s) => ({ s, r: recipeById(s.id) })).filter((x): x is { s: (typeof FLOATERS)[number]; r: Recipe } => !!x.r && !!x.r.photo)
  const titleY = useTransform(p, (v) => (reduce ? 0 : -seg(v, 0, 1) * 70))
  const titleO = useTransform(p, (v) => (reduce ? 1 : 1 - seg(v, 0.35, 0.95)))
  const hint = useTransform(p, (v) => 1 - seg(v, 0, 0.12))

  return (
    <section ref={ref} className="ld-hero" aria-label="Presentación">
      <div className="ld-hero-pin">
        {!reduce && items.map(({ s, r }) => <Floater key={s.id} r={r} spec={s} mx={mx} my={my} p={p} mobile={mobile} />)}
        {reduce && items.map(({ s, r }) => (
          <div key={s.id} className="ld-floater" style={{ left: `${s.x}%`, top: `${s.y}%`, width: `${s.w}vw`, transform: `rotate(${s.r}deg)` }}><Photo recipe={r} ratio="1 / 1" className="ld-plateimg" /></div>
        ))}
        <motion.div className="ld-hero-copy" style={{ y: titleY, opacity: titleO }}>
          <p className="ld-eyebrow">Recetario, modo cocina y asistente culinario</p>
          <h1 className="ld-h1">Cocina cualquier receta, paso a paso</h1>
          <p className="ld-lead">Descubre 100 recetas con fuentes, guarda y organiza las tuyas, cocina con temporizadores desde el móvil y resuelve dudas con un asistente de cocina.</p>
          <div className="ld-cta">
            <Link to="/app" className="btn solid ld-btn">Entrar en la aplicación <IconArrow /></Link>
            <a href="#recetario" className="btn ld-btn">Ver cómo funciona</a>
          </div>
        </motion.div>
        <motion.div className="ld-scrollhint" style={{ opacity: hint }} aria-hidden="true"><span /></motion.div>
      </div>
    </section>
  )
}
