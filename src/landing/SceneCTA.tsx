import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { motion, useTransform, type MotionValue } from 'motion/react'
import { Photo } from '../components/Photo'
import { IconArrow } from '../components/Icons'
import { useSceneProgress, recipeById, seg, ease, useIsMobile } from './kit'
import type { Recipe } from '../types'

const IDS = ['paella-de-marisco', 'tarta-tatin', 'ratatouille', 'pizza-napolitana', 'ceviche-peruano', 'tiramisu', 'moussaka', 'croquetas-de-jamon', 'focaccia', 'shakshuka', 'brioche', 'risotto-de-setas']
// posición en la rejilla 4 × 3 (col, fila) y lanzamiento (a dónde se van al principio)
const POS = [[0, 0], [1, 0], [2, 0], [3, 0], [0, 1], [3, 1], [0, 2], [1, 2], [2, 2], [3, 2], [1, 1], [2, 1]]

function MTile({ r, i, p, mobile }: { r: Recipe; i: number; p: MotionValue<number>; mobile: boolean }) {
  const [c, row] = POS[i]
  const dx = (c - 1.5) * (mobile ? 70 : 140), dy = (row - 1) * (mobile ? 60 : 110)
  const x = useTransform(p, (v) => (1 - ease(seg(v, 0, 0.7))) * dx * 3.2)
  const y = useTransform(p, (v) => (1 - ease(seg(v, 0, 0.7))) * dy * 3.2)
  const s = useTransform(p, (v) => 1.5 - 0.5 * ease(seg(v, 0, 0.7)))
  const rot = useTransform(p, (v) => (1 - ease(seg(v, 0, 0.7))) * (c - 1.5) * 9)
  return <motion.div className={`ld-mt m${i}`} style={{ x, y, scale: s, rotate: rot, gridColumn: c + 1, gridRow: row + 1 }}><Photo recipe={r} ratio="1 / 1" /></motion.div>
}

export function SceneCTA() {
  const ref = useRef<HTMLElement>(null)
  const { p, reduce } = useSceneProgress(ref)
  const mobile = useIsMobile()
  const rs = IDS.map(recipeById).filter((r): r is Recipe => !!r)
  const veil = useTransform(p, (v) => (reduce ? 1 : seg(v, 0.5, 0.85)))
  const veilY = useTransform(veil, (v) => (1 - v) * 24)
  return (
    <section ref={ref} id="cta-scene" className="ld-scene" style={{ height: mobile ? '220svh' : '240svh' }} aria-label="Empezar">
      <div className="ld-pin ld-cta">
        <div className="ld-mosaic">
          {reduce ? rs.map((r, i) => <div key={r.id} className={`ld-mt m${i}`} style={{ gridColumn: POS[i][0] + 1, gridRow: POS[i][1] + 1 }}><Photo recipe={r} ratio="1 / 1" /></div>) : rs.map((r, i) => <MTile key={r.id} r={r} i={i} p={p} mobile={mobile} />)}
        </div>
        <motion.div className="ld-cta-card" style={{ opacity: veil, y: veilY }}>
          <h2 className="ld-h2 big">Empieza a cocinar hoy</h2>
          <p className="ld-lead">Tu recetario, tus colecciones y un asistente de cocina, listos para usar en el navegador.</p>
          <Link to="/app" className="btn solid ld-btn">Entrar en la aplicación <IconArrow /></Link>
        </motion.div>
      </div>
    </section>
  )
}
