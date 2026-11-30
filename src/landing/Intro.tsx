import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, useTransform } from 'motion/react'
import { IconArrow } from '../components/Icons'
import { HeroSequence, useHeroManifest } from './HeroSequence'
import { Device } from './Device'
import { photoRecipes, photoUrl, screen, seg, ease, useIsMobile, useSceneProgress } from './kit'

export function Intro() {
  const ref = useRef<HTMLElement>(null)
  const { p, reduce } = useSceneProgress(ref)
  const mobile = useIsMobile()
  const manifest = useHeroManifest()
  const [ready, setReady] = useState(false)
  const cover = photoRecipes(['paella-de-marisco', 'risotto-de-setas', 'tarta-tatin', 'moussaka', 'pizza-napolitana'])[0] ?? photoRecipes()[0]
  const seq = manifest && !reduce // con vídeo real y sin «movimiento reducido»

  // Guion: 0–.72 secuencia · .72–.86 el fuego lo llena todo y se apaga · .84–1 aparece el producto
  const fireOut = useTransform(p, (v) => (seq ? seg(v, 0.7, 0.86) : 0))
  const productO = useTransform(p, (v) => (seq ? ease(seg(v, 0.82, 0.94)) : 1))
  const productY = useTransform(p, (v) => (seq ? (1 - ease(seg(v, 0.82, 1))) * 120 : 0))
  const rotY = useTransform(p, (v) => (reduce ? 0 : (seq ? -22 + 22 * ease(seg(v, 0.84, 1)) : -10 + 10 * ease(seg(v, 0, 0.9)))))
  const rotX = useTransform(p, (v) => (reduce ? 0 : 8 - 8 * ease(seg(v, 0.84, 1))))
  const bgScale = useTransform(p, (v) => (seq ? 1 : 1.12 - 0.12 * seg(v, 0, 1)))
  const titleO = useTransform(p, (v) => (seq ? ease(seg(v, 0.86, 0.96)) : 1 - seg(v, 0.55, 0.8)))
  const hint = useTransform(p, (v) => 1 - seg(v, 0, 0.06))

  const skip = () => document.getElementById('producto')?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' })

  return (
    <section ref={ref} className="ld2-intro" style={{ height: seq ? (mobile ? '440svh' : '560svh') : (mobile ? '170svh' : '190svh') }} aria-label="Introducción">
      <div className="ld2-pin">
        {seq ? <HeroSequence progress={p} manifest={manifest} mobile={mobile} onReady={() => setReady(true)} /> : (
          cover && <motion.img className="ld2-cover" src={photoUrl(cover)} alt="" style={{ scale: bgScale }} />
        )}
        <div className="ld2-shade" />
        <motion.div className="ld2-fire" style={{ opacity: fireOut }} aria-hidden="true" />
        {seq && <p className={`ld2-loading ${ready ? 'off' : ''}`} aria-hidden="true">Preparando la cocina…</p>}

        <motion.div className="ld2-copy" style={{ opacity: titleO }}>
          <h1 className="ld2-h1">Cocinar, ahora con todo a mano</h1>
          <p className="ld2-lead">Recetas con fuentes, pasos con temporizador y un asistente culinario. En el móvil, en la tablet y en el ordenador.</p>
          <div className="ld2-cta">
            <Link to="/app" className="btn ld2-btn warm">Entrar en la aplicación <IconArrow /></Link>
            <a href="#producto" className="btn ld2-btn ghost">Ver cómo funciona</a>
          </div>
        </motion.div>

        <motion.div className="ld2-device" style={{ opacity: productO, y: productY, rotateY: rotY, rotateX: rotX }}>
          <Device><img src={screen('home')} alt="Pantalla de inicio de la aplicación" /></Device>
        </motion.div>

        {seq && <button className="ld2-skip" onClick={skip}>Saltar introducción</button>}
        <motion.span className="ld2-hint" style={{ opacity: hint }} aria-hidden="true">Desplázate</motion.span>
      </div>
    </section>
  )
}
