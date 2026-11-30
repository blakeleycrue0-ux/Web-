import { useRef } from 'react'
import { motion, useTransform, type MotionValue } from 'motion/react'
import { Photo } from '../components/Photo'
import { IconHeart, IconCheck, IconPlus } from '../components/Icons'
import { recipeById, useSceneProgress, useStage, useTyped, useIsMobile, seg, ease, mix } from './kit'
import { totalMin, DIFFICULTY_LABEL, type Recipe } from '../types'
import { fmtDuration } from '../lib/scale'

const IDS = ['gazpacho-andaluz', 'tarta-de-queso-al-horno', 'shakshuka', 'moussaka', 'pizza-napolitana', 'salmon-al-horno-con-limon']
const STEPS = [
  { t: 'Descubre', d: 'Busca por plato, ingrediente o técnica y filtra por tiempo y dificultad entre las 100 recetas.' },
  { t: 'Guarda', d: 'Marca tus favoritas y añádelas a tu recetario con un toque.' },
  { t: 'Organiza', d: 'Agrúpalas en colecciones: cenas, entre semana, para regalar.' },
  { t: 'Crea', d: 'Escribe tus propias recetas con ingredientes, pasos, temporizadores y fotografía.' },
]

export function SceneCopy({ id, kicker, title, items, active, dark = false }: { id?: string; kicker: string; title: string; items: { t: string; d: string }[]; active: number; dark?: boolean }) {
  return (
    <div className={`ld-copy ${dark ? 'dark' : ''}`} id={id}>
      <p className="ld-eyebrow">{kicker}</p>
      <h2 className="ld-h2">{title}</h2>
      <ol className="ld-steps">
        {items.map((s, i) => (
          <li key={s.t} className={i === active ? 'on' : i < active ? 'past' : ''}>
            <span className="ld-stepno num">{i + 1}</span>
            <div><h3>{s.t}</h3><p>{s.d}</p></div>
          </li>
        ))}
      </ol>
    </div>
  )
}

function Tile({ r, style }: { r: Recipe; style?: React.ComponentProps<typeof motion.div>['style'] }) {
  return (
    <motion.div className="ld-tile" style={style}>
      <Photo recipe={r} ratio="4 / 3" />
      <p className="ld-tile-t">{r.title}</p>
      <p className="ld-tile-m num">{fmtDuration(totalMin(r))} · {DIFFICULTY_LABEL[r.difficulty]}</p>
    </motion.div>
  )
}

export function SceneRecetario() {
  const ref = useRef<HTMLElement>(null)
  const { p, reduce } = useSceneProgress(ref)
  const mobile = useIsMobile()
  const active = useStage(p, 4, reduce)
  const rs = IDS.map(recipeById).filter((r): r is Recipe => !!r)
  const query = useTyped(p, 'tomate', 0.02, 0.14, reduce)
  const count = useTransform(p, (v) => `${Math.round(mix(100, 11, ease(seg(v, 0.12, 0.2))))} recetas`)

  // 1 · tarjetas entran
  const tileIn = (i: number) => ({
    opacity: useTransform(p, (v) => (reduce ? 1 : seg(v, 0.02 + i * 0.015, 0.12 + i * 0.015))),
    y: useTransform(p, (v) => (reduce ? 0 : (1 - ease(seg(v, 0.02 + i * 0.015, 0.12 + i * 0.015))) * 36)),
  })
  const t0 = tileIn(0), t1 = tileIn(1), t2 = tileIn(2), t3 = tileIn(3), t4 = tileIn(4), t5 = tileIn(5)
  const ins = [t0, t1, t2, t3, t4, t5]

  // 2 · la tarjeta 3 se guarda y 3 · viaja a la colección
  const heart = useTransform(p, (v): number => (seg(v, 0.31, 0.34) > 0.5 ? 1 : 0))
  const dim = useTransform(p, (v) => 1 - 0.55 * seg(v, 0.26, 0.32) * (1 - seg(v, 0.74, 0.8)))
  const heroScale = useTransform(p, (v) => 1 + 0.07 * ease(seg(v, 0.26, 0.34)) - (mobile ? 0 : 0.6) * ease(seg(v, 0.52, 0.66)))
  const heroX = useTransform(p, (v) => (mobile ? 0 : ease(seg(v, 0.52, 0.66)) * 138) + '%')
  const heroY = useTransform(p, (v) => (mobile ? 0 : ease(seg(v, 0.52, 0.66)) * 92) + '%')
  const heroO = useTransform(p, (v) => (mobile ? 1 - seg(v, 0.55, 0.65) : 1) * (1 - seg(v, 0.7, 0.76)))
  const heartScale = useTransform(heart, [0, 1], [0.8, 1])
  const toast = useTransform(p, (v) => seg(v, 0.34, 0.38) * (1 - seg(v, 0.46, 0.5)))
  const rail = useTransform(p, (v) => seg(v, 0.46, 0.54))
  const landed = useTransform(p, (v): number => (seg(v, 0.64, 0.68) > 0.5 ? 1 : 0))
  const editor = useTransform(p, (v) => (1 - ease(seg(v, 0.74, 0.86))) * 105 + '%')
  const edName = useTyped(p, 'Tarta de manzana de casa', 0.82, 0.9, reduce)
  const edRows = useTransform(p, (v) => seg(v, 0.88, 0.97))
  const edBtn = useTransform(p, (v): number => (seg(v, 0.97, 0.99) > 0.5 ? 1 : 0))
  const toastY = useTransform(toast, [0, 1], [10, 0])
  const edRowsY = useTransform(edRows, [0, 1], [10, 0])
  const pubBg = useTransform(edBtn, [0, 1], ['#111', '#E4572E'])
  const tileOps = ins.map((t) => useTransform([t.opacity, dim], ([a, b]: number[]) => a * b))

  return (
    <section ref={ref} id="recetario" className="ld-scene" style={{ height: mobile ? '330svh' : '380svh' }} aria-label="Recetario">
      <div className="ld-pin ld-split">
        <SceneCopy kicker="Recetario" title="Descubre, guarda, organiza y crea" items={STEPS} active={active} />
        <div className="ld-stage">
          <div className="ld-window" role="img" aria-label="Demostración de la aplicación: buscar, guardar, organizar y crear recetas">
            <div className="ld-wbar">
              <span className="ld-search"><i>⌕</i> {query || 'Buscar recetas'}<b className="ld-caret" /></span>
              <motion.span className="ld-count num">{count}</motion.span>
            </div>
            <div className="ld-wbody">
              <div className="ld-grid3">
                {rs.map((r, i) => i === 2 ? (
                  <motion.div key={r.id} className="ld-tile ld-hero-tile" style={{ opacity: ins[i].opacity, y: ins[i].y, scale: heroScale, x: heroX, translateY: heroY, zIndex: 4 }}>
                    <motion.div style={{ opacity: heroO }}>
                      <div className="ld-photo-wrap">
                        <Photo recipe={r} ratio="4 / 3" />
                        <motion.span className="ld-heart" style={{ scale: heartScale }}><IconHeart on={false} /><motion.span className="fill" style={{ opacity: heart }}><IconHeart on /></motion.span></motion.span>
                      </div>
                      <p className="ld-tile-t">{r.title}</p>
                      <p className="ld-tile-m num">{fmtDuration(totalMin(r))} · {DIFFICULTY_LABEL[r.difficulty]}</p>
                    </motion.div>
                  </motion.div>
                ) : (
                  <Tile key={r.id} r={r} style={{ opacity: tileOps[i], y: ins[i].y }} />
                ))}
              </div>
              <motion.aside className="ld-rail" style={{ opacity: rail }}>
                <p className="ld-rail-h">Mis colecciones</p>
                <p className="ld-pill">Entre semana <b className="num">3</b></p>
                <p className="ld-pill target">Cenas <motion.b className="num" style={{ opacity: 1 }}>{<Count v={landed} />}</motion.b></p>
                <p className="ld-pill">Para regalar <b className="num">2</b></p>
                <p className="ld-pill ghost"><IconPlus width={14} height={14} /> Nueva colección</p>
              </motion.aside>
              <motion.p className="ld-toast" style={{ opacity: toast, y: toastY }}><IconCheck width={16} height={16} /> Guardada en Mis recetas</motion.p>
            </div>
            <motion.div className="ld-editor" style={{ x: editor }}>
              <p className="ld-ed-h">Nueva receta</p>
              <p className="ld-field">Nombre</p>
              <p className="ld-input">{edName || ' '}<b className="ld-caret" /></p>
              <motion.div className="ld-rows" style={{ opacity: edRows, y: edRowsY }}>
                <p className="ld-field">Ingredientes</p>
                <p className="ld-row"><span className="num">800 g</span> Manzanas reineta</p>
                <p className="ld-row"><span className="num">120 g</span> Azúcar</p>
                <p className="ld-row"><span className="num">1</span> Lámina de hojaldre</p>
              </motion.div>
              <motion.span className="ld-pubbtn" style={{ background: pubBg }}>Publicar receta</motion.span>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  )
}

function Count({ v }: { v: MotionValue<number> }) {
  const n = useTransform(v, (x) => String(1 + x))
  return <motion.span>{n}</motion.span>
}
