import { useRef } from 'react'
import { motion, useTransform } from 'motion/react'
import { useSceneProgress, useStage, useTyped, useIsMobile, seg } from './kit'
import { SceneCopy } from './SceneRecetario'
import { recipeById } from './kit'
import { scaleIngredient, formatQty, pluralUnit } from '../lib/scale'

const STEPS = [
  { t: 'Resuelve problemas', d: 'Mayonesa cortada, bechamel con grumos, masa que no sube: pregunta y recibe una solución concreta.' },
  { t: 'Adapta recetas', d: 'Cambia las raciones, sustituye ingredientes o ajusta una receta tuya a lo que tienes en casa.' },
  { t: 'Explica técnicas', d: 'Desde un fondo oscuro hasta un punto de caramelo, paso a paso y con temperaturas.' },
]

const EX = [
  {
    q: '¿Por qué se me ha cortado la mayonesa?',
    a: 'Casi siempre es una de tres cosas: el aceite entró demasiado rápido, los ingredientes estaban a distinta temperatura o había poca yema para tanto aceite.\n\nPara recuperarla: pon una yema (o una cucharada de agua) en un bol limpio y añade la mayonesa cortada en hilo muy fino, batiendo sin parar. Cuando ligue, puedes ir echando el resto más deprisa.',
  },
  { q: 'Adapta las croquetas de jamón de 8 a 24 raciones.', a: '' },
  {
    q: 'Explícame cómo hacer un fondo oscuro.',
    a: 'Un fondo oscuro se basa en dorar bien antes de cocer:\n\n1. Asa huesos de ternera a 220 °C unos 45 minutos.\n2. Añade cebolla, zanahoria, apio y concentrado de tomate; sigue 20 minutos.\n3. Desglasa con vino tinto y pasa todo a una olla.\n4. Cubre con agua fría y cuece a fuego mínimo unas 8 horas, espumando.\n5. Cuela, sin sal, y reduce si quieres concentrarlo.',
  },
]

export function SceneAI() {
  const ref = useRef<HTMLElement>(null)
  const { p, reduce } = useSceneProgress(ref)
  const mobile = useIsMobile()
  const ex = useStage(p, 3, reduce)
  const r = recipeById('croquetas-de-jamon')!
  const scaled = r.ingredients.slice(0, 5).map((i) => scaleIngredient(i, r.servings, 24))

  // Cada ejemplo ocupa un tercio: 0–.14 pregunta, .14–.2 pensando, .2–.92 respuesta
  const local = useTransform(p, (v) => { const x = v * 3; return x - Math.floor(Math.min(x, 2.999)) })
  const q0 = useTyped(local, EX[ex].q, 0.02, 0.14, reduce && false)
  const ans = useTyped(local, EX[ex].a, 0.22, 0.9, false)
  const thinking = useTransform(local, (v) => (seg(v, 0.14, 0.2) > 0 && seg(v, 0.2, 0.22) < 1 ? 1 : 0))
  const tbl = useTransform(local, (v) => seg(v, 0.22, 0.45))
  const tblY = useTransform(tbl, [0, 1], [12, 0])

  const question = reduce ? EX[ex].q : q0
  const answer = reduce ? EX[ex].a : ans

  return (
    <section ref={ref} id="asistente" className="ld-scene dark" style={{ height: mobile ? '330svh' : '360svh' }} aria-label="Asistente culinario">
      <div className="ld-pin ld-split">
        <SceneCopy dark kicker="Asistente culinario" title="Un asistente que entiende de cocina" items={STEPS} active={ex} />
        <div className="ld-stage">
          <div className="ld-chat">
            <p className="ld-demo-badge"><b>Demostración animada</b> · Respuestas de ejemplo escritas a mano, no generadas en directo</p>
            <div className="ld-chat-body">
              <p className="ld-bubble user">{question}<b className="ld-caret" /></p>
              <motion.p className="ld-dots" style={{ opacity: thinking }} aria-hidden="true"><i /><i /><i /></motion.p>
              {ex === 1 ? (
                <motion.div className="ld-bubble bot" style={{ opacity: tbl, y: tblY }}>
                  <p>Multiplico todas las cantidades por 3. La sal y la nuez moscada, mejor probarlas antes de escalarlas del todo.</p>
                  <table className="ld-table num">
                    <tbody>
                      {scaled.map((i, k) => { const q = formatQty(i.q, i.u); const o = formatQty(r.ingredients[k].q, r.ingredients[k].u); return (
                        <tr key={i.name}><td>{i.name}</td><td className="was">{o.qty} {pluralUnit(o.unit, o.qty)}{o.unit && !pluralUnit(o.unit, o.qty) ? '' : ''}</td><td><b>{q.qty} {pluralUnit(q.unit, q.qty) || q.unit}</b></td></tr>
                      ) })}
                    </tbody>
                  </table>
                </motion.div>
              ) : (
                <p className="ld-bubble bot pre">{answer}<b className="ld-caret" /></p>
              )}
            </div>
            <p className="ld-compose" aria-hidden="true">Escribe tu pregunta…</p>
          </div>
          <p className="ld-note">En la aplicación, el asistente responde con un modelo de IA real una vez conectas tu clave de API. Sin clave, te lo indica y no inventa respuestas.</p>
        </div>
      </div>
    </section>
  )
}
