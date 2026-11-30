import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { motion } from 'motion/react'
import { brand } from '../brand'
import { useEffect } from 'react'

export const SECTIONS = [
  { n: '01', label: 'Inicio', to: '/', end: true },
  { n: '02', label: 'Explorar', to: '/explorar' },
  { n: '03', label: 'Mis recetas', to: '/mis-recetas' },
  { n: '04', label: 'Asistente', to: '/asistente' },
  { n: '05', label: 'Herramientas', to: '/herramientas' },
]

export function Layout() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return (
    <div className="app">
      <header className="nav noprint">
        <div className="slot">
          {brand.logo ? <img src={brand.logo} alt={brand.name ?? ''} /> : brand.name ? <span className="name">{brand.name}</span> : null}
        </div>
        <nav className="menu" aria-label="Secciones">
          {SECTIONS.map((s) => (
            <NavLink key={s.to} to={s.to} end={s.end}>
              <span className="n">{s.n}</span>{s.label}
            </NavLink>
          ))}
        </nav>
      </header>
      <motion.main
        key={pathname.split('/')[1] + (pathname.split('/')[2] ?? '')}
        className="page" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32, ease: [0.23, 1, 0.32, 1] }}
      >
        <Outlet />
      </motion.main>
      <footer className="foot noprint">
        <span>{brand.name ?? ''}</span>
        <span>Las cantidades son orientativas. Respeta siempre las normas de seguridad alimentaria.</span>
      </footer>
      <nav className="tabs noprint" aria-label="Secciones">
        {SECTIONS.map((s) => (
          <NavLink key={s.to} to={s.to} end={s.end}>
            <span className="n">{s.n}</span><span className="l">{s.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
