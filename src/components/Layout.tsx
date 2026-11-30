import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { brand } from '../brand'
import { IconSun, IconMoon, IconHome, IconCompass, IconBook, IconChat, IconTools, IconSearch, IconPlus } from './Icons'

export const SECTIONS = [
  { label: 'Inicio', to: '/app', end: true, Icon: IconHome },
  { label: 'Explorar', to: '/app/explorar', Icon: IconCompass },
  { label: 'Mis recetas', to: '/app/mis-recetas', Icon: IconBook },
  { label: 'Asistente', to: '/app/asistente', Icon: IconChat },
  { label: 'Herramientas', to: '/app/herramientas', Icon: IconTools },
]

export function BrandMark({ className = '' }: { className?: string }) {
  if (brand.logo) return <img className={className} src={brand.logo} alt={brand.name ?? ''} height={22} />
  if (brand.name) return <span className={`brand-name ${className}`}>{brand.name}</span>
  return null
}

export function Layout() {
  const { pathname } = useLocation()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === 'dark')
  const toggleTheme = () => { const n = !dark; setDark(n); document.documentElement.dataset.theme = n ? 'dark' : 'light'; try { localStorage.setItem('theme', n ? 'dark' : 'light') } catch { /* sin almacenamiento */ } }
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  const key = pathname.split('/').slice(0, 4).join('/')
  return (
    <div className="app">
      <header className="nav noprint">
        <div className="nav-in">
          <Link to="/" className="nav-brand" aria-label="Página de presentación"><BrandMark /></Link>
          <nav className="menu" aria-label="Secciones">
            {SECTIONS.map((s) => (<NavLink key={s.to} to={s.to} end={s.end}>{s.label}</NavLink>))}
          </nav>
          <form className="nav-search" role="search" onSubmit={(e) => { e.preventDefault(); nav(`/app/explorar${q ? `?q=${encodeURIComponent(q)}` : ''}`) }}>
            <IconSearch width={17} height={17} />
            <label className="sr" htmlFor="nav-q">Buscar recetas</label>
            <input id="nav-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar recetas" />
          </form>
          <button className="btn icon quiet nav-theme" onClick={toggleTheme} aria-label={dark ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'} aria-pressed={dark}>{dark ? <IconSun width={18} height={18} /> : <IconMoon width={18} height={18} />}</button>
          <Link to="/app/mis-recetas/nueva" className="btn solid nav-new"><IconPlus width={16} height={16} /><span>Nueva receta</span></Link>
        </div>
      </header>
      <motion.main
        key={key} className="page" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
      >
        <Outlet />
      </motion.main>
      <footer className="foot noprint">
        <span>{brand.name ?? ''}</span>
        <span>Las cantidades son orientativas. Respeta siempre las normas de seguridad alimentaria.</span>
      </footer>
      <nav className="tabs noprint" aria-label="Secciones">
        {SECTIONS.map(({ to, end, label, Icon }) => (
          <NavLink key={to} to={to} end={end}><Icon width={22} height={22} /><span className="l">{label}</span></NavLink>
        ))}
      </nav>
    </div>
  )
}
