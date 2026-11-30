import { Link, useNavigate } from 'react-router-dom'
import { useMemo, useState } from 'react'
import { useRecipes } from '../data'
import { useStore } from '../lib/store'
import { CATEGORIES, totalMin } from '../types'
import { RecipeCard } from '../components/RecipeCard'
import { Photo } from '../components/Photo'
import { IconArrow, IconSearch, IconPlus, IconChat, IconFlame } from '../components/Icons'

const day = () => Math.floor(Date.now() / 86400000)
const QUICK = [
  { l: 'Menos de 30 min', to: '/app/explorar?t=30' },
  { l: 'Fáciles', to: '/app/explorar?d=1' },
  { l: 'Postres', to: '/app/explorar?cat=Pastelería' },
  { l: 'Con huevo', to: '/app/explorar?ing=huevo' },
  { l: 'Con tomate', to: '/app/explorar?ing=tomate' },
]
const ASK = ['¿Por qué se me ha cortado la mayonesa?', 'Adapta esta receta para 12 personas', '¿Qué cocino con huevos y patatas?']

export function Home() {
  const all = useRecipes()
  const nav = useNavigate()
  const saved = useStore((s) => s.saved)
  const favorites = useStore((s) => s.favorites)
  const sessions = useStore((s) => s.sessions)
  const mine = useStore((s) => s.mine)
  const recent = useStore((s) => s.recent)
  const [q, setQ] = useState('')
  const byId = useMemo(() => new Map(all.map((r) => [r.id, r])), [all])

  const pool = useMemo(() => { const w = all.filter((r) => r.photo); return w.length >= 6 ? w : all }, [all])
  const featured = useMemo(() => { const s = (day() * 5) % pool.length; return Array.from({ length: 3 }, (_, k) => pool[(s + k * 11) % pool.length]) }, [pool])
  const quick = useMemo(() => pool.filter((r) => totalMin(r) <= 30).slice(day() % 3, (day() % 3) + 8), [pool])
  const savedList = useMemo(() => {
    const ids = [...saved.map((s) => s.id), ...favorites, ...recent]
    return [...new Set(ids)].map((i) => byId.get(i)).filter((r): r is NonNullable<typeof r> => !!r).slice(0, 10)
  }, [saved, favorites, recent, byId])
  const counts = useMemo(() => { const c: Record<string, number> = {}; all.forEach((r) => (c[r.category] = (c[r.category] ?? 0) + 1)); return c }, [all])
  const session = sessions[0]; const sr = session ? byId.get(session.recipeId) : undefined

  return (
    <div className="ahome">
      <section className="ah-search">
        <h1>¿Qué vas a cocinar hoy?</h1>
        <form role="search" onSubmit={(e) => { e.preventDefault(); nav(`/app/explorar${q ? `?q=${encodeURIComponent(q)}` : ''}`) }}>
          <IconSearch width={20} height={20} />
          <label className="sr" htmlFor="home-q">Buscar recetas</label>
          <input id="home-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Busca por plato, ingrediente o técnica" autoComplete="off" />
          <button className="btn solid" type="submit">Buscar</button>
        </form>
        <ul className="ah-quick" aria-label="Búsquedas rápidas">{QUICK.map((c) => (<li key={c.l}><Link to={c.to} className="chip">{c.l}</Link></li>))}</ul>
      </section>

      {sr && session && (
        <section className="ah-cont" aria-label="Continuar cocinando">
          <Link to={`/app/cocinar/${sr.id}`} className="ah-cont-in">
            <div className="ah-cont-ph"><Photo recipe={sr} ratio="1 / 1" /></div>
            <div className="ah-cont-tx">
              <p className="kicker accent">Continuar cocinando</p>
              <h2>{sr.title}</h2>
              <div className="ah-bar"><i style={{ width: `${((session.step + 1) / sr.steps.length) * 100}%` }} /></div>
              <p className="muted small num">Paso {session.step + 1} de {sr.steps.length}</p>
            </div>
            <span className="btn solid sm">Continuar <IconArrow width={16} height={16} /></span>
          </Link>
        </section>
      )}

      <section className="ah-sec">
        <div className="ah-head"><h2>Recetas destacadas</h2><Link to="/app/explorar" className="link">Ver toda la biblioteca</Link></div>
        <div className="ah-feat">
          <RecipeCard r={featured[0]} ratio="16 / 10" size="lg" badge="Receta del día" />
          <div className="ah-feat-side"><RecipeCard r={featured[1]} ratio="16 / 9" /><RecipeCard r={featured[2]} ratio="16 / 9" /></div>
        </div>
      </section>

      <section className="ah-sec">
        <div className="ah-head"><h2>{savedList.length ? 'Tus recetas guardadas' : 'Guarda tus recetas favoritas'}</h2>{savedList.length > 0 && <Link to="/app/mis-recetas" className="link">Ver todas</Link>}</div>
        {savedList.length ? (
          <div className="ah-row">{savedList.map((r) => (<RecipeCard key={r.id} r={r} size="sm" />))}</div>
        ) : (
          <p className="ah-empty">Pulsa el corazón de cualquier receta y aparecerá aquí, junto a las que hayas visto últimamente.</p>
        )}
      </section>

      <section className="ah-sec">
        <div className="ah-head"><h2>Listas en media hora</h2><Link to="/app/explorar?t=30" className="link">Ver más</Link></div>
        <div className="ah-row">{quick.map((r) => (<RecipeCard key={r.id} r={r} size="sm" />))}</div>
      </section>

      <section className="ah-sec">
        <div className="ah-head"><h2>Categorías</h2></div>
        <ul className="ah-cats">{CATEGORIES.map((c) => (<li key={c}><Link to={`/app/explorar?cat=${encodeURIComponent(c)}`} className="chip lg">{c}<b className="num">{counts[c] ?? 0}</b></Link></li>))}</ul>
      </section>

      <section className="ah-two">
        <div className="ah-ask">
          <p className="kicker"><IconChat width={16} height={16} /> Asistente culinario</p>
          <h2>Resuelve tus dudas de cocina</h2>
          <ul>{ASK.map((a) => (<li key={a}><Link to={`/app/asistente?q=${encodeURIComponent(a)}`}>{a}<IconArrow width={16} height={16} /></Link></li>))}</ul>
        </div>
        <div className="ah-create">
          <p className="kicker"><IconFlame width={16} height={16} /> Tu recetario</p>
          <h2>{mine.length ? `${mine.length} receta${mine.length === 1 ? '' : 's'} tuya${mine.length === 1 ? '' : 's'}` : 'Escribe tu primera receta'}</h2>
          <p>Con ingredientes, pasos, temporizadores y tu fotografía. También puedes importarla desde un texto.</p>
          <div className="row wrap"><Link to="/app/mis-recetas/nueva" className="btn solid"><IconPlus width={16} height={16} /> Crear receta</Link>{mine.length > 0 && <Link to="/app/mis-recetas" className="btn">Ver mis recetas</Link>}</div>
        </div>
      </section>
    </div>
  )
}
