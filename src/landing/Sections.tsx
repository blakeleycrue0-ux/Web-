import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, useTransform } from 'motion/react'
import { IconArrow } from '../components/Icons'
import { Device } from './Device'
import { photoRecipes, photoUrl, screen, seg, ease, mix, useFlow, useIsMobile, useSceneProgress, useStage, useTyped } from './kit'
import { totalMin } from '../types'
import { fmtDuration } from '../lib/scale'

function Shot({ name, alt, className = '' }: { name: string; alt: string; className?: string }) {
  const [ok, setOk] = useState(true)
  return ok ? <img className={className} src={screen(name)} alt={alt} loading="lazy" decoding="async" onError={() => setOk(false)} /> : null
}

function Copy({ kicker, title, items, active }: { kicker: string; title: string; items: { t: string; d: string }[]; active: number }) {
  return (
    <div className="ld2-copy2">
      <p className="ld2-kicker">{kicker}</p>
      <h2 className="ld2-h2">{title}</h2>
      <ol>{items.map((s, i) => (<li key={s.t} className={i === active ? 'on' : ''}><h3>{s.t}</h3><p>{s.d}</p></li>))}</ol>
    </div>
  )
}

/* ---------------- 2 · Producto ---------------- */
const FLOATS = [
  { x: 2, y: 8, w: 15, d: 0.8 }, { x: 80, y: 6, w: 17, d: 1 }, { x: 4, y: 62, w: 13, d: 0.55 }, { x: 84, y: 60, w: 14, d: 0.7 }, { x: 36, y: 84, w: 11, d: 0.4 }, { x: 62, y: 2, w: 9, d: 0.3 },
]
export function Producto() {
  const ref = useRef<HTMLElement>(null)
  const { p, reduce } = useSceneProgress(ref)
  const mobile = useIsMobile()
  const rs = photoRecipes().slice(0, FLOATS.length)
  const active = useStage(p, 3, reduce)
  const rot = useTransform(p, (v) => (reduce ? 0 : mix(-16, 12, v)))
  const tilt = useTransform(p, (v) => (reduce ? 0 : mix(6, -4, v)))
  const sc = useTransform(p, (v) => (reduce ? 1 : mix(0.92, 1.06, ease(seg(v, 0, 0.5)))))
  const a = useTransform(p, (v) => (v < 0.36 ? 1 : 1 - seg(v, 0.36, 0.42)))
  const b = useTransform(p, (v) => seg(v, 0.36, 0.42) * (1 - seg(v, 0.7, 0.76)))
  const c = useTransform(p, (v) => seg(v, 0.7, 0.76))
  const fl = FLOATS.map((f) => ({ f, y: useTransform(p, [0, 1], [mobile ? 30 : 90 * f.d, mobile ? -30 : -190 * f.d]), r: useTransform(p, [0, 1], [-5 * f.d, 9 * f.d]) }))
  return (
    <section ref={ref} id="producto" className="ld2-scene dark" style={{ height: mobile ? '320svh' : '380svh' }} aria-label="Una nueva forma de cocinar">
      <div className="ld2-pin ld2-two">
        <Copy kicker="Descubre una nueva forma de cocinar" title="Todo tu recetario en una sola pantalla" active={active} items={[
          { t: 'Descubre', d: 'Cien recetas con su fotografía, tiempos, dificultad y fuentes.' },
          { t: 'Cocina', d: 'Cada receta con las cantidades ajustadas a tus raciones.' },
          { t: 'Encuentra', d: 'Busca por plato, ingrediente o técnica y filtra al instante.' },
        ]} />
        <div className="ld2-stagebox">
          {!mobile && fl.map(({ f, y, r }, i) => rs[i] && (<motion.img key={rs[i].id} className="ld2-float" src={photoUrl(rs[i])} alt={rs[i].title} style={{ left: `${f.x}%`, top: `${f.y}%`, width: `${f.w}vw`, y, rotate: r, zIndex: Math.round(f.d * 10) }} />))}
          <motion.div className="ld2-phone3d" style={{ rotateY: rot, rotateX: tilt, scale: sc }}>
            <Device>
              <motion.div className="ld2-scr" style={{ opacity: a }}><Shot name="home" alt="Inicio de la aplicación" /></motion.div>
              <motion.div className="ld2-scr" style={{ opacity: b }}><Shot name="recipe" alt="Receta con ingredientes y pasos" /></motion.div>
              <motion.div className="ld2-scr" style={{ opacity: c }}><Shot name="explore" alt="Biblioteca con búsqueda y filtros" /></motion.div>
            </Device>
          </motion.div>
        </div>
      </div>
    </section>
  )
}

/* ---------------- 3 · Recetario (galería horizontal) ---------------- */
export function Recetario() {
  const ref = useRef<HTMLElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const { p, reduce } = useSceneProgress(ref)
  const mobile = useIsMobile()
  const [shift, setShift] = useState(0)
  const rs = photoRecipes().slice(0, 18)
  useLayoutEffect(() => {
    const m = () => setShift(Math.max(0, (track.current?.scrollWidth ?? 0) - window.innerWidth + 48))
    m(); const ro = new ResizeObserver(m); if (track.current) ro.observe(track.current); window.addEventListener('resize', m)
    return () => { ro.disconnect(); window.removeEventListener('resize', m) }
  }, [rs.length])
  const x = useTransform(p, (v) => (reduce ? 0 : -v * shift))
  const items: React.ReactElement[] = []
  const shots = [['explore', 'Búsqueda y filtros'], ['favoritos', 'Favoritos'], ['colecciones', 'Colecciones']]
  rs.forEach((r, i) => {
    const big = i % 4 === 0, tall = i % 3 === 1
    items.push(
      <figure key={r.id} className={`ld2-g ${big ? 'big' : tall ? 'tall' : ''}`}>
        <img src={photoUrl(r)} alt={r.title} loading="lazy" decoding="async" />
        <figcaption><b>{r.title}</b><span className="num">{fmtDuration(totalMin(r))}</span></figcaption>
      </figure>,
    )
    if (i === 2 || i === 7 || i === 12) { const s = shots[[2, 7, 12].indexOf(i)]; items.push(<div key={s[0]} className="ld2-gshot"><Device><Shot name={s[0]} alt={s[1]} /></Device><p>{s[1]}</p></div>) }
  })
  return (
    <section ref={ref} id="recetario" className="ld2-scene warm" style={{ height: reduce ? 'auto' : mobile ? '380svh' : '460svh' }} aria-label="Recetario">
      <div className="ld2-pin ld2-gal">
        <div className="ld2-galhead"><p className="ld2-kicker dark">Recetario</p><h2 className="ld2-h2 ink">Cien recetas.<br />Las tuyas, aparte.</h2><p>Busca, marca tus favoritas y agrúpalas en colecciones.</p></div>
        <motion.div ref={track} className="ld2-track" style={{ x }}>{items}</motion.div>
      </div>
    </section>
  )
}

/* ---------------- 4 · Modo cocina ---------------- */
export function Cocina() {
  const ref = useRef<HTMLElement>(null)
  const { p, reduce } = useSceneProgress(ref)
  const mobile = useIsMobile()
  const stage = useStage(p, 4, reduce)
  const rot = useTransform(p, (v) => (reduce ? 0 : mix(14, -12, v)))
  const lift = useTransform(p, (v) => (reduce ? 0 : mix(40, -30, v)))
  const names = ['cook1', 'cook2', 'cook3', 'cook4']
  return (
    <section ref={ref} id="cocina" className="ld2-scene dark" style={{ height: mobile ? '360svh' : '420svh' }} aria-label="Modo cocina">
      <div className="ld2-pin ld2-two rev">
        <div className="ld2-stagebox solo">
          <motion.div className="ld2-phone3d big" style={{ rotateY: rot, y: lift }}>
            <Device>{names.map((n, i) => (<motion.div key={n} className="ld2-scr" animate={{ opacity: stage === i ? 1 : 0 }} transition={{ duration: 0.35 }}><Shot name={n} alt={`Modo cocina, paso ${i + 1}`} /></motion.div>))}</Device>
          </motion.div>
        </div>
        <Copy kicker="Modo cocina" title="Sigue la receta con las manos ocupadas" active={stage} items={[
          { t: 'Un paso cada vez', d: 'Instrucciones claras, grandes y sin distracciones.' },
          { t: 'Cantidades exactas', d: 'Los ingredientes de cada paso, ajustados a tus raciones.' },
          { t: 'Temporizadores', d: 'Lanza el tiempo del paso y sigue: se mantiene aunque avances.' },
          { t: 'Pantalla activa', d: 'No se apaga mientras cocinas. Opcional: control por voz.' },
        ]} />
      </div>
    </section>
  )
}

/* ---------------- 5 · Asistente ---------------- */
const QA = [
  { q: '¿Por qué se me ha cortado la mayonesa?', a: 'Casi siempre: aceite añadido demasiado rápido, ingredientes a distinta temperatura o poca yema. Para recuperarla, pon una yema en un bol limpio y añade la mayonesa cortada en hilo, batiendo.' },
  { q: 'Adapta las croquetas a 24 raciones.', a: 'Multiplico por 3: 300 g de mantequilla, 300 g de harina, 2,4 l de leche y 360 g de jamón. Prueba la sal antes de escalarla del todo.' },
  { q: 'Explícame cómo hacer un fondo oscuro.', a: 'Asa los huesos a 220 °C unos 45 minutos, añade verduras y tomate, desglasa con vino y cuece a fuego mínimo unas 8 horas, espumando. Cuela sin sal.' },
]
export function Asistente() {
  const ref = useRef<HTMLElement>(null)
  const { p, reduce } = useSceneProgress(ref)
  const mobile = useIsMobile()
  const ex = useStage(p, 3, reduce)
  const local = useTransform(p, (v) => { const k = v * 3; return k - Math.floor(Math.min(k, 2.999)) })
  const q = useTyped(local, QA[ex].q, 0.02, 0.2, false)
  const a = useTyped(local, QA[ex].a, 0.26, 0.92, false)
  const pic = photoRecipes(['osobuco-a-la-milanesa', 'confit-de-pato', 'risotto-de-setas', 'brioche', 'tarta-tatin'])[0] ?? photoRecipes()[0]
  const zoom = useTransform(p, (v) => (reduce ? 1 : mix(1.15, 1, v)))
  const panelX = useTransform(p, (v) => (reduce ? 0 : mix(40, 0, ease(seg(v, 0, 0.12)))))
  return (
    <section ref={ref} id="asistente" className="ld2-scene dark" style={{ height: mobile ? '340svh' : '380svh' }} aria-label="Asistente culinario">
      <div className="ld2-pin ld2-ai">
        {pic && <motion.img className="ld2-aipic" src={photoUrl(pic)} alt={pic.title} style={{ scale: zoom }} />}
        <div className="ld2-aishade" />
        <motion.div className="ld2-aipanel" style={{ x: panelX }}>
          <p className="ld2-kicker">Asistente culinario</p>
          <h2 className="ld2-h2">Cuando algo sale mal, pregunta</h2>
          <p className="ld2-demo"><b>Demostración animada.</b> Respuestas de ejemplo escritas a mano; no se generan en directo.</p>
          <p className="ld2-q">{q}<i className="ld2-caret" /></p>
          <p className="ld2-a">{a}</p>
          <p className="ld2-aifoot">En la aplicación responde un modelo de IA real cuando conectas tu clave de API; sin clave, lo indica y no inventa respuestas.</p>
        </motion.div>
      </div>
    </section>
  )
}

/* ---------------- 6 · Herramientas ---------------- */
const TOOLS = [
  { n: 'ficha', t: 'Fichas técnicas y escandallos', d: 'Peso bruto y neto, mermas, coste por ración e impresión en PDF.' },
  { n: 'conversor', t: 'Conversiones', d: 'Gramos, onzas, tazas, °C y °F, y de volumen a peso.' },
  { n: 'temporizadores', t: 'Temporizadores', d: 'Varios a la vez, también fuera del modo cocina.' },
  { n: 'costes', t: 'Costes y mermas', d: 'Cuánto cuesta realmente cada ración.' },
]
export function Herramientas() {
  const ref = useRef<HTMLElement>(null)
  const { p, reduce } = useSceneProgress(ref)
  const mobile = useIsMobile()
  const act = useStage(p, TOOLS.length, reduce)
  const sheets = TOOLS.map((t, i) => ({
    t,
    x: useTransform(p, (v) => (reduce ? 0 : (1 - ease(seg(v, i * 0.25, i * 0.25 + 0.14))) * (i === 0 ? 0 : 120) + '%')),
    r: useTransform(p, (v) => (reduce ? 0 : (-4 + i * 3) * (1 - 0.3 * seg(v, i * 0.25, 1)))),
    dim: useTransform(p, (v) => (reduce ? 1 : 1 - 0.5 * seg(v, (i + 1) * 0.25, (i + 1) * 0.25 + 0.1))),
  }))
  return (
    <section ref={ref} id="herramientas" className="ld2-scene warm" style={{ height: mobile ? '360svh' : '420svh' }} aria-label="Herramientas profesionales">
      <div className="ld2-pin ld2-two">
        <div className="ld2-copy2 ink">
          <p className="ld2-kicker dark">Herramientas profesionales</p>
          <h2 className="ld2-h2 ink">Las cuentas de una cocina profesional</h2>
          <ol>{TOOLS.map((s, i) => (<li key={s.n} className={i === act ? 'on' : ''}><h3>{s.t}</h3><p>{s.d}</p></li>))}</ol>
        </div>
        <div className="ld2-sheets">
          {sheets.map(({ t, x, r, dim }, i) => (<motion.div key={t.n} className="ld2-sheet" style={{ x, rotate: r, opacity: dim, zIndex: i + 1, top: `${i * 4}%`, left: `${i * 3}%` }}><Shot name={t.n} alt={t.t} /></motion.div>))}
        </div>
      </div>
    </section>
  )
}

/* ---------------- 7 · Cierre ---------------- */
export function Cierre() {
  const ref = useRef<HTMLElement>(null)
  const { p, reduce } = useFlow(ref)
  const pic = photoRecipes(['tarta-tatin', 'brioche', 'tiramisu', 'brownie', 'paella-de-marisco'])[0] ?? photoRecipes()[0]
  const sc = useTransform(p, (v) => (reduce ? 1 : mix(1.18, 1, seg(v, 0, 0.6))))
  const o = useTransform(p, (v) => (reduce ? 1 : ease(seg(v, 0.25, 0.5))))
  useEffect(() => {}, [])
  return (
    <section ref={ref} className="ld2-close" aria-label="Empezar">
      {pic && <motion.img className="ld2-closepic" src={photoUrl(pic)} alt={pic.title} style={{ scale: sc }} />}
      <div className="ld2-closeshade" />
      <motion.div className="ld2-closecopy" style={{ opacity: o }}>
        <h2 className="ld2-h2 big">A la mesa, con todo preparado</h2>
        <Link to="/app" className="btn ld2-btn warm">Entrar en la aplicación <IconArrow /></Link>
      </motion.div>
    </section>
  )
}
