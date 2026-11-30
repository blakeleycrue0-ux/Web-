import { useRef } from 'react'
import { motion, useTransform } from 'motion/react'
import { Photo } from '../components/Photo'
import { useSceneProgress, useStage, useIsMobile, recipeById, seg, ease } from './kit'
import { SceneCopy } from './SceneRecetario'
import { fmtClock, formatQty, pluralUnit, scaleIngredient } from '../lib/scale'

const STEPS = [
  { t: 'Un paso a la vez', d: 'Cada paso con su foto, instrucciones claras y los ingredientes exactos que necesitas en ese momento.' },
  { t: 'Temporizadores', d: 'Lanza el tiempo del paso y sigue cocinando: se mantiene aunque avances.' },
  { t: 'Manos libres', d: 'Pantalla siempre activa y control por voz opcional: «siguiente», «anterior», «repetir».' },
]

export function SceneCook() {
  const ref = useRef<HTMLElement>(null)
  const { p, reduce } = useSceneProgress(ref)
  const mobile = useIsMobile()
  const r = recipeById('croquetas-de-jamon')!
  const shown = [0, 1, 2, 4] // pasos que se muestran en la demo
  const N = shown.length
  const idx = useStage(p, N, reduce)
  const info = useStage(p, 3, reduce)
  const step = r.steps[shown[idx]]
  const prog = useTransform(p, (v) => (reduce ? 1 : (shown.length ? seg(v, 0.05, 0.95) : 0)))
  const phoneY = useTransform(p, (v) => (reduce ? 0 : (1 - ease(seg(v, 0, 0.12))) * 80))
  const tilt = useTransform(p, (v) => (reduce ? 0 : mobile ? 0 : (v - 0.5) * -6))
  const timerLeft = useTransform(p, (v) => { const local = v * N - Math.floor(Math.min(v * N, N - 0.001)); return step.timer ? fmtClock(Math.max(0, step.timer * (1 - seg(local, 0.15, 0.95)))) : '' })
  const used = (step.uses ?? []).slice(0, 3).map((i) => ({ ing: r.ingredients[i], s: scaleIngredient(r.ingredients[i], r.servings, 8) }))

  return (
    <section ref={ref} id="cocina" className="ld-scene tint" style={{ height: mobile ? '340svh' : '380svh' }} aria-label="Modo cocina">
      <div className="ld-pin ld-split rev">
        <div className="ld-stage ld-phones">
          <motion.div className="ld-phone" style={{ y: phoneY, rotate: tilt }} role="img" aria-label="Demostración del modo cocina en un móvil">
            <div className="ld-phone-in">
              <div className="ld-cphoto"><Photo recipe={r} ratio="16 / 10" /></div>
              <div className="ld-cprog">{shown.map((_, i) => (<i key={i} className={i <= idx ? 'on' : ''} />))}</div>
              <div className="ld-cbody" key={idx}>
                <p className="ld-ck">Paso {shown[idx] + 1} de {r.steps.length}</p>
                <h3 className="ld-ct">{step.title}</h3>
                <p className="ld-cx">{step.text.length > 150 ? step.text.slice(0, 147).replace(/\s+\S*$/, '') + '…' : step.text}</p>
                <div className="ld-cing">
                  {used.map(({ ing, s }) => { const q = formatQty(s.q, s.u); return <span key={ing.name} className="num"><b>{q.qty} {pluralUnit(q.unit, q.qty) || q.unit}</b> {ing.name}</span> })}
                </div>
                {step.timer ? <p className="ld-ctimer num"><motion.span>{timerLeft}</motion.span><small>Temporizador del paso</small></p> : null}
              </div>
              <div className="ld-cnav"><span>Anterior</span><b>Siguiente</b></div>
              <motion.i className="ld-cbar" style={{ scaleX: prog }} />
            </div>
          </motion.div>
          <motion.div className="ld-chip float a" style={{ y: useTransform(p, [0, 1], [30, -50]) }}>8 raciones · cantidades recalculadas</motion.div>
          <motion.div className="ld-chip float b" style={{ y: useTransform(p, [0, 1], [60, -30]) }}>Pantalla activa</motion.div>
        </div>
        <SceneCopy kicker="Modo cocina" title="Cocina siguiendo la receta, sin tocar el móvil con las manos sucias" items={STEPS} active={info} />
      </div>
    </section>
  )
}
