import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { brand } from '../brand'
import { Intro } from '../landing/Intro'
import { Producto, Recetario, Cocina, Asistente, Herramientas, Cierre } from '../landing/Sections'

export function Landing() {
  useEffect(() => { document.title = 'Cocinar con todo a mano · recetas, modo cocina y asistente'; document.documentElement.classList.add('is-landing'); return () => document.documentElement.classList.remove('is-landing') }, [])
  return (
    <div className="landing2">
      <header className="ld2-nav">
        <div className="ld2-nav-in">
          <a href="#top" className="ld2-brand">{brand.logo ? <img src={brand.logo} alt={brand.name ?? ''} height={22} /> : brand.name ?? ''}</a>
          <nav aria-label="Secciones"><a href="#recetario">Recetario</a><a href="#cocina">Modo cocina</a><a href="#asistente">Asistente</a><a href="#herramientas">Herramientas</a></nav>
          <Link to="/app" className="btn ld2-nav-btn">Entrar</Link>
        </div>
      </header>
      <main id="top"><Intro /><Producto /><Recetario /><Cocina /><Asistente /><Herramientas /><Cierre /></main>
      <footer className="ld2-foot">
        <span>{brand.name ?? ''}</span>
        <span>Recetas con fuentes citadas · Fotografías con licencia libre y crédito en cada receta · Tus datos se guardan en tu dispositivo</span>
        <Link to="/app/creditos">Créditos de imágenes</Link>
      </footer>
    </div>
  )
}
