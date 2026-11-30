import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { brand } from '../brand'
import { Hero } from '../landing/Hero'
import { SceneRecetario } from '../landing/SceneRecetario'
import { SceneAI } from '../landing/SceneAI'
import { SceneCook } from '../landing/SceneCook'
import { SceneTools } from '../landing/SceneTools'
import { SceneCTA } from '../landing/SceneCTA'

export function Landing() {
  useEffect(() => { document.title = 'Recetas, modo cocina y asistente culinario'; document.documentElement.classList.add('is-landing'); return () => document.documentElement.classList.remove('is-landing') }, [])
  return (
    <div className="landing">
      <header className="ld-nav">
        <div className="ld-nav-in">
          <a href="#top" className="ld-brand">{brand.logo ? <img src={brand.logo} alt={brand.name ?? ''} height={22} /> : brand.name ?? ''}</a>
          <nav aria-label="Secciones de la presentación">
            <a href="#recetario">Recetario</a><a href="#asistente">Asistente</a><a href="#cocina">Modo cocina</a><a href="#herramientas">Herramientas</a>
          </nav>
          <Link to="/app" className="btn solid ld-nav-btn">Entrar</Link>
        </div>
      </header>
      <main id="top">
        <Hero />
        <SceneRecetario />
        <SceneAI />
        <SceneCook />
        <SceneTools />
        <SceneCTA />
      </main>
      <footer className="ld-foot"><span>{brand.name ?? ''}</span><span>Recetas con fuentes citadas · Fotografías con licencia libre · Sin registro: tus datos se guardan en tu dispositivo</span></footer>
    </div>
  )
}
