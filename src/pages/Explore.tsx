import { useMemo, useState, useDeferredValue } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useRecipes } from '../data'
import { useStore, toggleFavorite, toggleSaved } from '../lib/store'
import { CATEGORIES, DIFFICULTY_LABEL, totalMin } from '../types'
import { applyFilters, emptyFilters, type Filters } from '../lib/search'
import { Photo } from '../components/Photo'
import { IconHeart, IconPlus, IconCheck, IconSearch, IconClose } from '../components/Icons'
import { fmtDuration } from '../lib/scale'

const TIMES = [{ l: '15 min', v: 15 }, { l: '30 min', v: 30 }, { l: '1 h', v: 60 }, { l: '2 h', v: 120 }]
const PAGE = 48

export function Explore() {
  const all = useRecipes()
  const favorites = useStore((s) => s.favorites)
  const saved = useStore((s) => s.saved)
  const [sp, setSp] = useSearchParams()
  const [shown, setShown] = useState(PAGE)
  const [open, setOpen] = useState(false)
  const [ingDraft, setIngDraft] = useState('')

  const f: Filters = useMemo(() => ({
    ...emptyFilters,
    q: sp.get('q') ?? '',
    cats: sp.getAll('cat'),
    diff: sp.getAll('d').map(Number),
    maxMin: sp.get('t') ? Number(sp.get('t')) : null,
    techs: sp.getAll('tec'),
    ings: sp.getAll('ing'),
    sort: (sp.get('o') as Filters['sort']) ?? 'relevancia',
    only: (sp.get('s') as Filters['only']) ?? 'todas',
  }), [sp])
  const dq = useDeferredValue(f)

  const set = (mut: (p: URLSearchParams) => void) => {
    const p = new URLSearchParams(sp); mut(p); setSp(p, { replace: true }); setShown(PAGE)
  }
  const toggle = (key: string, val: string) => set((p) => {
    const cur = p.getAll(key)
    p.delete(key)
    ;(cur.includes(val) ? cur.filter((x) => x !== val) : [...cur, val]).forEach((x) => p.append(key, x))
  })

  const results = useMemo(
    () => applyFilters(all, dq, { favorites, saved: saved.map((s) => s.id) }),
    [all, dq, favorites, saved],
  )
  const techCounts = useMemo(() => {
    const c = new Map<string, number>()
    all.forEach((r) => r.techniques.forEach((t) => c.set(t, (c.get(t) ?? 0) + 1)))
    return [...c.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es')).slice(0, 24)
  }, [all])
  const catCounts = useMemo(() => {
    const c: Record<string, number> = {}
    all.forEach((r) => (c[r.category] = (c[r.category] ?? 0) + 1))
    return c
  }, [all])
  const active = f.cats.length + f.diff.length + f.techs.length + f.ings.length + (f.maxMin ? 1 : 0) + (f.only !== 'todas' ? 1 : 0)
  const savedIds = new Set(saved.map((s) => s.id))

  return (
    <div className="explore">
      <header className="ex-head">
        <div className="spread">
          <span className="kicker accent num">02</span>
          <span className="kicker muted num">{results.length} de {all.length} recetas</span>
        </div>
        <h1 className="display ex-title">Explorar</h1>
        <label className="ex-search">
          <IconSearch />
          <span className="sr">Buscar recetas</span>
          <input className="input" type="search" value={f.q} placeholder="Busca por plato, ingrediente, técnica…" onChange={(e) => set((p) => (e.target.value ? p.set('q', e.target.value) : p.delete('q')))} />
        </label>
      </header>

      <div className="ex-body">
        <button className="btn ex-toggle" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          {open ? 'Cerrar filtros' : `Filtros${active ? ` · ${active}` : ''}`}
        </button>

        <aside className={`ex-filters ${open ? 'open' : ''}`} aria-label="Filtros">
          <fieldset>
            <legend className="kicker muted">Mostrar</legend>
            <div className="chips">
              {(['todas', 'favoritas', 'guardadas', 'mias'] as const).map((o) => (
                <button key={o} className="chip" aria-pressed={f.only === o} onClick={() => set((p) => (o === 'todas' ? p.delete('s') : p.set('s', o)))}>
                  {{ todas: 'Todas', favoritas: 'Favoritas', guardadas: 'Guardadas', mias: 'Mías' }[o]}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="kicker muted">Categoría</legend>
            <ul className="flist">
              {CATEGORIES.map((c) => (
                <li key={c}>
                  <button role="checkbox" aria-checked={f.cats.includes(c)} className="frow" onClick={() => toggle('cat', c)}>
                    <span className="check" data-on={f.cats.includes(c)} />
                    <span className="grow">{c}</span>
                    <span className="muted num small">{catCounts[c] ?? 0}</span>
                  </button>
                </li>
              ))}
            </ul>
          </fieldset>
          <fieldset>
            <legend className="kicker muted">Dificultad</legend>
            <div className="chips">
              {([1, 2, 3] as const).map((d) => (
                <button key={d} className="chip" aria-pressed={f.diff.includes(d)} onClick={() => toggle('d', String(d))}>{DIFFICULTY_LABEL[d]}</button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="kicker muted">Tiempo total hasta</legend>
            <div className="chips">
              {TIMES.map((t) => (
                <button key={t.v} className="chip" aria-pressed={f.maxMin === t.v} onClick={() => set((p) => (f.maxMin === t.v ? p.delete('t') : p.set('t', String(t.v))))}>{t.l}</button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="kicker muted">Con ingredientes</legend>
            <form onSubmit={(e) => { e.preventDefault(); if (ingDraft.trim()) { toggle('ing', ingDraft.trim()); setIngDraft('') } }}>
              <input className="input" value={ingDraft} onChange={(e) => setIngDraft(e.target.value)} placeholder="tomate, ajo… (Intro para añadir)" aria-label="Añadir ingrediente al filtro" />
            </form>
            <div className="chips" style={{ marginTop: 10 }}>
              {f.ings.map((g) => (
                <button key={g} className="chip" aria-pressed="true" onClick={() => toggle('ing', g)}>{g} <IconClose width={12} height={12} /></button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="kicker muted">Técnicas</legend>
            <div className="chips">
              {techCounts.map(([t]) => (
                <button key={t} className="chip" aria-pressed={f.techs.includes(t)} onClick={() => toggle('tec', t)}>{t}</button>
              ))}
            </div>
          </fieldset>
          {active > 0 && <button className="btn quiet sm" onClick={() => setSp(f.q ? { q: f.q } : {}, { replace: true })}>Limpiar filtros</button>}
        </aside>

        <section className="ex-results" aria-live="polite">
          <div className="ex-bar spread bb">
            <span className="kicker muted num">{results.length} resultados</span>
            <label className="row">
              <span className="kicker muted">Ordenar</span>
              <select className="select ex-sort" value={f.sort} onChange={(e) => set((p) => (e.target.value === 'relevancia' ? p.delete('o') : p.set('o', e.target.value)))}>
                <option value="relevancia">Relevancia</option>
                <option value="titulo">Título A–Z</option>
                <option value="tiempo">Menos tiempo</option>
                <option value="dificultad">Más fáciles</option>
                <option value="recientes">Recientes</option>
              </select>
            </label>
          </div>
          {results.length === 0 ? (
            <div className="empty">
              <p className="display" style={{ fontSize: 'clamp(32px,4vw,56px)' }}>Nada con esos criterios.</p>
              <p className="muted">Prueba con menos filtros o con otra palabra. También puedes <Link to={`/app/asistente?q=${encodeURIComponent(f.q || 'Recomiéndame una receta')}`} className="link">preguntar al asistente</Link>.</p>
            </div>
          ) : (
            <ul className="ex-grid">
              {results.slice(0, shown).map((r, i) => (
                <li key={r.id} className="ex-item">
                  <Link to={`/app/receta/${r.id}`} className="ex-link">
                    <Photo recipe={r} ratio="1 / 1" sizes="25vw" />
                  </Link>
                  <div className="ex-meta">
                    <div className="spread">
                      <span className="kicker accent num">{String(i + 1).padStart(2, '0')}</span>
                      <span className="kicker muted">{r.category}</span>
                    </div>
                    <Link to={`/app/receta/${r.id}`}><h3 className="tile-title">{r.title}</h3></Link>
                    <div className="spread">
                      <span className="small muted num">{fmtDuration(totalMin(r))} · {DIFFICULTY_LABEL[r.difficulty]}</span>
                      <span className="row" style={{ gap: 2 }}>
                        <button className="btn icon sm quiet" style={{ border: 0 }} aria-pressed={favorites.includes(r.id)} aria-label={favorites.includes(r.id) ? 'Quitar de favoritos' : 'Añadir a favoritos'} onClick={() => toggleFavorite(r.id)}><IconHeart on={favorites.includes(r.id)} /></button>
                        <button className="btn icon sm quiet" style={{ border: 0 }} aria-pressed={savedIds.has(r.id)} aria-label={savedIds.has(r.id) ? 'Quitar de mi recetario' : 'Añadir a mi recetario'} onClick={() => toggleSaved(r.id)}>{savedIds.has(r.id) ? <IconCheck /> : <IconPlus />}</button>
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {results.length > shown && (
            <div className="more"><button className="btn" onClick={() => setShown((n) => n + PAGE)}>Mostrar más · {results.length - shown} restantes</button></div>
          )}
        </section>
      </div>
    </div>
  )
}
