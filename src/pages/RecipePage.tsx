import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useRecipe } from '../data'
import {
  useStore, toggleFavorite, toggleSaved, touchRecent, setServings, togglePrepared, upsertMine, uid,
  addCollection, toggleInCollection, deleteMine,
} from '../lib/store'
import { DIFFICULTY_LABEL, totalMin, type Recipe } from '../types'
import { formatQty, pluralUnit, fmtDuration, scaleIngredient } from '../lib/scale'
import { Photo } from '../components/Photo'
import { IconHeart, IconPlus, IconCheck, IconCopy, IconShare, IconPrint, IconEdit, IconTrash, IconSpark, IconFlame, IconTimer } from '../components/Icons'

export function RecipePage() {
  const { id } = useParams()
  const r = useRecipe(id)
  const nav = useNavigate()
  const favorites = useStore((s) => s.favorites)
  const saved = useStore((s) => s.saved)
  const collections = useStore((s) => s.collections)
  const servingsMap = useStore((s) => s.servings)
  const preparedMap = useStore((s) => s.prepared)
  const [menu, setMenu] = useState(false)
  const [newCol, setNewCol] = useState('')
  const [msg, setMsg] = useState('')

  useEffect(() => { if (r) touchRecent(r.id) }, [r?.id])
  useEffect(() => { if (r) document.title = r.title }, [r?.title])
  useEffect(() => () => { document.title = 'Gastronomía' }, [])

  const servings = r ? servingsMap[r.id] ?? r.servings : 1
  const prepared = (r && preparedMap[r.id]) || []
  const groups = useMemo(() => {
    if (!r) return []
    const out: { name?: string; items: { i: number; ing: Recipe['ingredients'][number] }[] }[] = []
    r.ingredients.forEach((ing, i) => {
      const last = out[out.length - 1]
      if (last && last.name === ing.group) last.items.push({ i, ing })
      else out.push({ name: ing.group, items: [{ i, ing }] })
    })
    return out
  }, [r])

  if (!r) return (
    <div className="empty" style={{ paddingTop: 96 }}>
      <p className="display" style={{ fontSize: 'clamp(40px,6vw,88px)' }}>Receta no encontrada</p>
      <p className="muted">Puede haberse eliminado. <Link className="link" to="/app/explorar">Volver a la biblioteca</Link></p>
    </div>
  )

  const isFav = favorites.includes(r.id)
  const isSaved = saved.some((s) => s.id === r.id)
  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(''), 2200) }

  const duplicate = () => {
    const copy: Recipe = { ...structuredClone(r), id: uid(), title: `${r.title} (copia)`, mine: true, draft: false, history: [] }
    upsertMine(copy)
    nav(`/app/mis-recetas/${copy.id}/editar`)
  }
  const share = async () => {
    const text = `${r.title} — ${fmtDuration(totalMin(r))}, ${r.servings} raciones\n\n${r.ingredients.map((i) => { const q = formatQty(i.q, i.u); return `· ${q.qty} ${q.unit} ${i.name}`.replace(/\s+/g, ' ') }).join('\n')}`
    try {
      if (navigator.share) await navigator.share({ title: r.title, text, url: location.href })
      else { await navigator.clipboard.writeText(`${text}\n\n${location.href}`); flash('Copiado al portapapeles') }
    } catch { /* cancelado */ }
  }

  return (
    <article className="recipe">
      <div className="rc-photo">
        <Photo recipe={r} ratio="auto" className="fill" priority sizes="50vw" />
      </div>

      <div className="rc-body">
        <header className="rc-head">
          <div className="spread rise">
            <Link to={`/app/explorar?cat=${encodeURIComponent(r.category)}`} className="kicker accent">{r.category}</Link>
            <span className="kicker muted">{r.region ?? ''}</span>
          </div>
          <h1 className="display rc-title rise" style={{ ['--i' as string]: 1 }}>{r.title}</h1>
          <p className="rc-desc rise" style={{ ['--i' as string]: 2 }}>{r.description}</p>
        </header>

        <dl className="rc-meta rise" style={{ ['--i' as string]: 3 }}>
          <div><dt>Preparación</dt><dd className="num">{fmtDuration(r.prepMin)}</dd></div>
          <div><dt>Cocción</dt><dd className="num">{r.cookMin ? fmtDuration(r.cookMin) : '—'}</dd></div>
          {r.restMin ? <div><dt>Reposo</dt><dd className="num">{fmtDuration(r.restMin)}</dd></div> : null}
          <div><dt>Total</dt><dd className="num">{fmtDuration(totalMin(r))}</dd></div>
          <div><dt>Dificultad</dt><dd>{DIFFICULTY_LABEL[r.difficulty]}</dd></div>
        </dl>

        <div className="rc-actions noprint">
          <Link to={`/app/cocinar/${r.id}`} className="btn solid"><IconFlame /> Empezar a cocinar</Link>
          <button className="btn" onClick={() => toggleSaved(r.id)} aria-pressed={isSaved}>{isSaved ? <IconCheck /> : <IconPlus />} {isSaved ? 'En mi recetario' : 'Guardar'}</button>
          <button className="btn" onClick={() => toggleFavorite(r.id)} aria-pressed={isFav}><IconHeart on={isFav} /> {isFav ? 'Favorita' : 'Favorita'}</button>
          <div className="menu-wrap">
            <button className="btn" onClick={() => setMenu((m) => !m)} aria-expanded={menu}>Colecciones</button>
            {menu && (
              <div className="pop" role="menu">
                {collections.length === 0 && <p className="small muted">Aún no tienes colecciones.</p>}
                {collections.map((c) => (
                  <button key={c.id} role="menuitemcheckbox" aria-checked={c.recipeIds.includes(r.id)} className="frow" onClick={() => toggleInCollection(c.id, r.id)}>
                    <span className="check" data-on={c.recipeIds.includes(r.id)} /><span className="grow">{c.name}</span>
                  </button>
                ))}
                <form className="row" onSubmit={(e) => { e.preventDefault(); if (newCol.trim()) { const cid = addCollection(newCol.trim()); toggleInCollection(cid, r.id); setNewCol('') } }}>
                  <input className="input" placeholder="Nueva colección" value={newCol} onChange={(e) => setNewCol(e.target.value)} aria-label="Nombre de la nueva colección" />
                  <button className="btn icon sm" aria-label="Crear colección"><IconPlus /></button>
                </form>
              </div>
            )}
          </div>
          <button className="btn quiet" onClick={duplicate}><IconCopy /> Duplicar</button>
          <button className="btn quiet" onClick={share}><IconShare /> Compartir</button>
          <button className="btn quiet" onClick={() => window.print()}><IconPrint /> Imprimir</button>
          <Link className="btn quiet" to={`/app/ficha/${r.id}`}>Ficha técnica</Link>
          <Link className="btn quiet" to={`/app/asistente?receta=${r.id}`}><IconSpark /> Preguntar al asistente</Link>
          {r.mine && <Link className="btn quiet" to={`/app/mis-recetas/${r.id}/editar`}><IconEdit /> Editar</Link>}
          {r.mine && <button className="btn quiet" onClick={() => { if (confirm('¿Eliminar esta receta?')) { deleteMine(r.id); nav('/app/mis-recetas') } }}><IconTrash /> Eliminar</button>}
        </div>
        <p className="small accent" role="status" style={{ minHeight: 20 }}>{msg}</p>

        <section className="rc-ings">
          <div className="rc-sec-head spread">
            <h2 className="kicker"><span className="accent num">01</span>&nbsp; Ingredientes</h2>
            <div className="stepper noprint" role="group" aria-label="Raciones">
              <button className="btn icon sm quiet" aria-label="Menos raciones" onClick={() => setServings(r.id, Math.max(1, servings - 1))}>−</button>
              <span className="num"><b>{servings}</b> {servings === 1 ? 'ración' : 'raciones'}</span>
              <button className="btn icon sm quiet" aria-label="Más raciones" onClick={() => setServings(r.id, servings + 1)}>+</button>
            </div>
          </div>
          {servings !== r.servings && <p className="small muted">Cantidades recalculadas desde {r.servings} raciones. <button className="link" onClick={() => setServings(r.id, r.servings)}>Restablecer</button></p>}
          {groups.map((g, gi) => (
            <div key={gi} className="ing-group">
              {g.name && <h3 className="kicker muted ing-g">{g.name}</h3>}
              <ul>
                {g.items.map(({ i, ing }) => {
                  const s = scaleIngredient(ing, r.servings, servings)
                  const q = formatQty(s.q, s.u)
                  const on = prepared.includes(i)
                  return (
                    <li key={i}>
                      <button className={`ing ${on ? 'done' : ''}`} role="checkbox" aria-checked={on} onClick={() => togglePrepared(r.id, i)}>
                        <span className="check noprint" data-on={on} />
                        <span className="ing-q num">{q.qty}<small>{pluralUnit(q.unit, q.qty) ? ` ${pluralUnit(q.unit, q.qty)}` : ''}</small></span>
                        <span className="ing-n">{ing.name}{ing.note && <em> · {ing.note}</em>}</span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
          {prepared.length > 0 && <p className="small muted noprint">{prepared.length} de {r.ingredients.length} preparados</p>}
        </section>

        <section className="rc-steps">
          <div className="rc-sec-head"><h2 className="kicker"><span className="accent num">02</span>&nbsp; Elaboración</h2></div>
          <ol>
            {r.steps.map((s, i) => (
              <li key={i} className="step">
                <span className="step-n serif num">{String(i + 1).padStart(2, '0')}</span>
                <div>
                  <h3 className="step-t">{s.title}</h3>
                  <p>{s.text}</p>
                  {(s.timer || s.temp) && (
                    <p className="step-chips">
                      {s.timer ? <span className="chip"><IconTimer width={14} height={14} />&nbsp;{fmtDuration(Math.round(s.timer / 60))}</span> : null}
                      {s.temp ? <span className="chip num"><IconFlame width={14} height={14} />&nbsp;{s.temp.c} °C</span> : null}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="rc-tech">
          <div className="rc-sec-head"><h2 className="kicker"><span className="accent num">03</span>&nbsp; Detalles técnicos</h2></div>
          <dl className="facts">
            {r.tools.length > 0 && <div><dt>Utensilios</dt><dd>{r.tools.join(' · ')}</dd></div>}
            {r.techniques.length > 0 && <div><dt>Técnicas</dt><dd>{r.techniques.map((t, k) => <span key={t}>{k > 0 && ' · '}<Link to={`/app/explorar?tec=${encodeURIComponent(t)}`} className="link-u">{t}</Link></span>)}</dd></div>}
            <div><dt>Alérgenos</dt><dd>{r.allergens.length ? r.allergens.join(' · ') : 'Ninguno de los 14 principales en la receta base'}</dd></div>
            {r.notes && <div><dt>Observaciones</dt><dd>{r.notes}</dd></div>}
            {r.storage && <div><dt>Conservación</dt><dd>{r.storage}</dd></div>}
            <div>
              <dt>Fuente</dt>
              <dd>
                {r.sources.map((s, k) => (
                  <span key={k} className="src">{s.url ? <a className="link-u" href={s.url} target="_blank" rel="noreferrer noopener">{s.name}</a> : s.name}{s.note ? <span className="muted"> — {s.note}</span> : null}</span>
                ))}
                {r.verifyNote && <span className="src muted small">{r.verified ? 'Verificación' : 'Sin contrastar'}: {r.verifyNote}</span>}
              </dd>
            </div>
          </dl>
          {r.photo && (
            <p className="small muted credit">
              {r.photo.generated ? 'Fotografía generada con IA para esta receta; no es una foto real del plato.' : <>Fotografía: {r.photo.credit} · {r.photo.license} · <a className="link-u" href={r.photo.sourceUrl} target="_blank" rel="noreferrer noopener">Wikimedia Commons</a></>}
            </p>
          )}
        </section>
      </div>
    </article>
  )
}
