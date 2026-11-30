import { Link, useNavigate } from 'react-router-dom'
import { useMemo, useState } from 'react'
import { useRecipes } from '../data'
import { useStore } from '../lib/store'
import { CATEGORIES } from '../types'
import { Photo } from '../components/Photo'
import { Tile, SectionHead, metaLine } from '../components/bits'
import { IconArrow } from '../components/Icons'
import { fmtDuration } from '../lib/scale'

const dayIndex = () => Math.floor(Date.now() / 86400000)

export function Home() {
  const all = useRecipes()
  const nav = useNavigate()
  const saved = useStore((s) => s.saved)
  const favorites = useStore((s) => s.favorites)
  const sessions = useStore((s) => s.sessions)
  const mine = useStore((s) => s.mine)
  const [q, setQ] = useState('')

  const pool = useMemo(() => {
    const withPhoto = all.filter((r) => r.photo)
    return withPhoto.length >= 5 ? withPhoto : all
  }, [all])
  const feat = pool[dayIndex() % pool.length]
  const selection = useMemo(() => {
    const start = (dayIndex() * 3) % pool.length
    return Array.from({ length: 5 }, (_, k) => pool[(start + 1 + k * 7) % pool.length]).filter((r) => r.id !== feat.id)
  }, [pool, feat.id])
  const byId = useMemo(() => new Map(all.map((r) => [r.id, r])), [all])
  const recentSaved = saved.slice(0, 4).map((s) => byId.get(s.id)).filter(Boolean)
  const counts = useMemo(() => {
    const c: Record<string, number> = {}
    all.forEach((r) => (c[r.category] = (c[r.category] ?? 0) + 1))
    return c
  }, [all])
  const session = sessions[0]
  const sessionRecipe = session ? byId.get(session.recipeId) : undefined

  return (
    <div className="home">
      {/* Portada */}
      <section className="cover">
        <div className="cover-photo veil">
          <Link to={`/receta/${feat.id}`} aria-label={feat.title}>
            <Photo recipe={feat} ratio="auto" className="fill zoom" priority sizes="60vw" />
          </Link>
        </div>
        <div className="cover-txt">
          <div className="spread rise" style={{ ['--i' as string]: 0 }}>
            <span className="kicker accent">Receta del día</span>
            <span className="kicker muted num">{feat.category}</span>
          </div>
          <h1 className="display cover-title rise" style={{ ['--i' as string]: 1 }}>
            <Link to={`/receta/${feat.id}`}>{feat.title}</Link>
          </h1>
          <div className="cover-foot rise" style={{ ['--i' as string]: 3 }}>
            <p className="cover-desc">{feat.description}</p>
            <div className="row wrap">
              <Link to={`/receta/${feat.id}`} className="btn solid">Leer la receta <IconArrow /></Link>
              <Link to={`/cocinar/${feat.id}`} className="btn">Empezar a cocinar</Link>
            </div>
            <p className="kicker muted num">{metaLine(feat)}</p>
          </div>
        </div>
      </section>

      {/* Tu cocina */}
      <section className="yours bt">
        <div className="col">
          <SectionHead n="01" title="Continuar" />
          {sessionRecipe && session ? (
            <Link to={`/cocinar/${sessionRecipe.id}`} className="cont">
              <span className="cond cont-n">{String(session.step + 1).padStart(2, '0')}</span>
              <span>
                <span className="kicker muted">Elaboración en curso</span>
                <span className="serif cont-t">{sessionRecipe.title}</span>
                <span className="small muted">Paso {session.step + 1} de {sessionRecipe.steps.length}</span>
              </span>
            </Link>
          ) : (
            <p className="empty-note muted">Cuando empieces a cocinar una receta, podrás retomarla aquí en el paso en que la dejaste.</p>
          )}
        </div>
        <div className="col bl">
          <SectionHead n="02" title="Guardadas" right={<Link to="/mis-recetas" className="link">Todas</Link>} />
          {recentSaved.length || favorites.length ? (
            <ul className="mini">
              {(recentSaved.length ? recentSaved : favorites.slice(0, 4).map((id) => byId.get(id)).filter(Boolean)).map((r, i) => r && (
                <li key={r.id}>
                  <Link to={`/receta/${r.id}`} className="mini-row">
                    <Photo recipe={r} ratio="1 / 1" className="mini-ph" />
                    <span className="mini-t">{r.title}</span>
                    <span className="kicker muted num">{fmtDuration(r.prepMin + r.cookMin + (r.restMin ?? 0))}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty-note muted">Guarda recetas desde la biblioteca y aparecerán aquí, las más recientes primero.</p>
          )}
        </div>
        <div className="col bl">
          <SectionHead n="03" title="Mis elaboraciones" right={<Link to="/mis-recetas/nueva" className="link">Nueva</Link>} />
          {mine.length ? (
            <ul className="mini">
              {mine.slice(0, 4).map((r) => (
                <li key={r.id}>
                  <Link to={`/receta/${r.id}`} className="mini-row">
                    <Photo recipe={r} ratio="1 / 1" className="mini-ph" />
                    <span className="mini-t">{r.title}{r.draft ? ' · borrador' : ''}</span>
                    <span className="kicker muted num">{fmtDuration(r.prepMin + r.cookMin + (r.restMin ?? 0))}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty-note muted">Escribe tu primera receta o conviértela desde una conversación con el asistente.</p>
          )}
        </div>
      </section>

      {/* Selección */}
      <section className="select">
        <SectionHead n="04" title="Selección editorial" right={<Link to="/explorar" className="link">Ver biblioteca</Link>} />
        <div className="select-grid">
          {selection.map((r, i) => (
            <div key={r.id} className={`sel sel-${i}`}><Tile r={r} i={i} ratio={i === 0 ? '3 / 4' : i === 3 ? '1 / 1' : '4 / 5'} big={i === 0} /></div>
          ))}
        </div>
      </section>

      {/* Categorías */}
      <section className="cats">
        <SectionHead n="05" title="Categorías" />
        <ol className="cat-list">
          {CATEGORIES.map((c, i) => (
            <li key={c}>
              <Link to={`/explorar?cat=${encodeURIComponent(c)}`} className="cat-row">
                <span className="kicker accent num">{String(i + 1).padStart(2, '0')}</span>
                <span className="display cat-name">{c}</span>
                <span className="kicker muted num">{counts[c] ?? 0}</span>
                <IconArrow className="cat-arrow" />
              </Link>
            </li>
          ))}
        </ol>
      </section>

      {/* Asistente */}
      <section className="ask bt">
        <span className="kicker accent">Asistente culinario</span>
        <form className="ask-form" onSubmit={(e) => { e.preventDefault(); nav(`/asistente${q ? `?q=${encodeURIComponent(q)}` : ''}`) }}>
          <label className="sr" htmlFor="ask-q">Pregunta de cocina</label>
          <input id="ask-q" className="input ask-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="¿Por qué se me ha cortado la mayonesa?" />
          <button className="btn" type="submit">Preguntar <IconArrow /></button>
        </form>
      </section>
    </div>
  )
}
