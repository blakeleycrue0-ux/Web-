import { useRef, useState } from 'react'
import { motion, useMotionValueEvent, useTransform, type MotionValue } from 'motion/react'
import { useSceneProgress, useStage, useIsMobile, recipeById, seg, ease, mix } from './kit'
import { SceneCopy } from './SceneRecetario'
import { formatQty, pluralUnit, scaleIngredient, fmtClock } from '../lib/scale'

const STEPS = [
  { t: 'Raciones', d: 'Cambia de 4 a 12 raciones y todas las cantidades se recalculan.' },
  { t: 'Conversiones y temporizadores', d: 'Gramos a onzas, °C a °F, y varios temporizadores a la vez.' },
  { t: 'Costes', d: 'Precio por ración con tus precios y mermas.' },
  { t: 'Fichas técnicas', d: 'Escandallo listo para imprimir o exportar.' },
]

function Ring({ p, a, b, total, label }: { p: MotionValue<number>; a: number; b: number; total: number; label: string }) {
  const off = useTransform(p, (v) => 188 * seg(v, a, b))
  const t = useTransform(p, (v) => fmtClock(total * (1 - seg(v, a, b))))
  return (
    <div className="ld-ring">
      <svg viewBox="0 0 70 70" aria-hidden="true"><circle cx="35" cy="35" r="30" className="bg" /><motion.circle cx="35" cy="35" r="30" className="fg" strokeDasharray={188} style={{ strokeDashoffset: off }} /></svg>
      <motion.b className="num">{t}</motion.b><span>{label}</span>
    </div>
  )
}

export function SceneTools() {
  const ref = useRef<HTMLElement>(null)
  const { p, reduce } = useSceneProgress(ref)
  const mobile = useIsMobile()
  const active = useStage(p, 4, reduce)
  const r = recipeById('tortilla-de-patatas')!
  const [serv, setServ] = useState(reduce ? 12 : 4)
  useMotionValueEvent(p, 'change', (v) => { const n = Math.round(mix(4, 12, ease(seg(v, 0.03, 0.22)))); setServ((o) => (o === n ? o : n)) })
  const list = r.ingredients.slice(0, 4).map((i) => scaleIngredient(i, r.servings, serv))
  const flip = useTransform(p, (v) => seg(v, 0.3, 0.38))
  const cost = useTransform(p, (v) => (reduce ? 1 : seg(v, 0.5, 0.7)))
  const costTxt = useTransform(cost, (c) => (5.28 * c).toFixed(2).replace('.', ',') + ' €')
  const perTxt = useTransform(cost, (c) => (1.32 * c).toFixed(2).replace('.', ',') + ' €')
  const sheet = useTransform(p, (v) => (reduce ? 1 : ease(seg(v, 0.74, 0.92))))
  const sheetY = useTransform(sheet, (s) => (1 - s) * 60 + '%')
  const sheetRot = useTransform(sheet, (s) => (1 - s) * 8)
  const rest = useTransform(sheet, (s) => 1 - 0.55 * s)

  return (
    <section ref={ref} id="herramientas" className="ld-scene" style={{ height: mobile ? '340svh' : '380svh' }} aria-label="Herramientas">
      <div className="ld-pin ld-split">
        <SceneCopy kicker="Herramientas" title="Las cuentas de la cocina, resueltas" items={STEPS} active={active} />
        <div className="ld-stage">
          <motion.div className="ld-bench" role="img" aria-label="Demostración de las herramientas: raciones, conversor, temporizadores, costes y ficha técnica" style={{ opacity: rest }}>
            <div className="ld-b-serv">
              <p className="ld-b-k">Raciones</p>
              <p className="ld-b-big num">{serv}</p>
              <ul>
                {list.map((i) => { const q = formatQty(i.q, i.u); return <li key={i.name}><b className="num">{q.qty} {pluralUnit(q.unit, q.qty) || q.unit}</b><span>{i.name.split('|')[0]}</span></li> })}
              </ul>
            </div>
            <div className="ld-b-conv">
              <p className="ld-b-k">Conversor</p>
              <p className="ld-b-pair num"><motion.span style={{ opacity: useTransform(flip, (f) => 1 - f), position: 'absolute' }}>250 g</motion.span><motion.span style={{ opacity: flip }}>8,8 oz</motion.span></p>
              <p className="ld-b-pair small num">200 °C = 392 °F</p>
            </div>
            <div className="ld-b-timers">
              <p className="ld-b-k">Temporizadores</p>
              <div className="ld-rings"><Ring p={p} a={0.36} b={0.62} total={540} label="Pasta" /><Ring p={p} a={0.38} b={0.7} total={600} label="Huevos" /><Ring p={p} a={0.42} b={0.78} total={300} label="Reposo" /></div>
            </div>
            <div className="ld-b-cost">
              <p className="ld-b-k">Coste · precios de ejemplo</p>
              <p className="ld-b-big num"><motion.span>{perTxt}</motion.span><small>por ración</small></p>
              <p className="num ld-b-tot">Total <motion.b>{costTxt}</motion.b></p>
            </div>
          </motion.div>
          <motion.div className="ld-sheet" style={{ y: sheetY, rotate: sheetRot, opacity: sheet }} aria-hidden="true">
            <p className="ld-sheet-k">Ficha técnica</p>
            <p className="ld-sheet-t">{r.title}</p>
            <table className="num"><thead><tr><th>Ingrediente</th><th>Bruto</th><th>Merma</th><th>Neto</th><th>Coste</th></tr></thead>
              <tbody>
                <tr><td>Patatas</td><td>800 g</td><td>20 %</td><td>640 g</td><td>1,60 €</td></tr>
                <tr><td>Huevos</td><td>360 g</td><td>12 %</td><td>317 g</td><td>1,80 €</td></tr>
                <tr><td>Aceite</td><td>250 g</td><td>0 %</td><td>250 g</td><td>1,88 €</td></tr>
              </tbody>
              <tfoot><tr><td colSpan={4}>Coste por ración (4)</td><td>1,32 €</td></tr></tfoot>
            </table>
          </motion.div>
        </div>
      </div>
    </section>
  )
}
