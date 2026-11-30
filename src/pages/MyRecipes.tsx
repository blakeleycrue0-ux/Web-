import { useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useRecipes } from '../data'
import {
  useStore, deleteMine, uid, upsertMine, toggleFavorite, toggleSaved, addCollection, renameCollection,
  removeCollection, toggleInCollection, exportData, importData,
} from '../lib/store'
import type { Recipe } from '../types'
import { totalMin, DIFFICULTY_LABEL } from '../types'
import { fmtDuration } from '../lib/scale'
import { Photo } from '../components/Photo'
import { IconPlus, IconCopy, IconEdit, IconTrash, IconHeart, IconClose } from '../components/Icons'

type Tab = 'todas' | 'mias' | 'guardadas' | 'favoritas' | 'colecciones'
const TABS: { id: Tab; label: string }[] = [
  { id: 'todas', label: 'Todo' }, { id: 'mias', label: 'Escritas por mí' }, { id: 'guardadas', label: 'Guardadas' },
  { id: 'favoritas', label: 'Favoritas' }, { id: 'colecciones', label: 'Colecciones' },
]

export function MyRecipes() {
  const all = useRecipes()
  const nav = useNavigate()
  const mine = useStore((s) => s.mine)
  const saved = useStore((s) => s.saved)
  const favorites = useStore((s) => s.favorites)
  const collections = useStore((s) => s.collections)
  const [tab, setTab] = useState<Tab>('todas')
  const [cid, setCid] = useState<string | null>(null)
  const [newName, setNewName] = useState('')
  const [note, setNote] = useState('')
  const file = useRef<HTMLInputElement>(null)
  const byId = useMemo(() => new Map(all.map((r) => [r.id, r])), [all])

  const list: Recipe[] = useMemo(() => {
    const savedR = saved.map((s) => byId.get(s.id)).filter(Boolean) as Recipe[]
    const favR = favorites.map((id) => byId.get(id)).filter(Boolean) as Recipe[]
    if (tab === 'mias') return mine
    if (tab === 'guardadas') return savedR
    if (tab === 'favoritas') return favR
    if (tab === 'colecciones') return cid ? (collections.find((c) => c.id === cid)?.recipeIds.map((id) => byId.get(id)).filter(Boolean) as Recipe[]) ?? [] : []
    const m = new Map<string, Recipe>()
    ;[...mine, ...savedR, ...favR].forEach((r) => m.set(r.id, r))
    return [...m.values()]
  }, [tab, mine, saved, favorites, collections, cid, byId])

  const duplicate = (r: Recipe) => {
    const c: Recipe = { ...structuredClone(r), id: uid(), title: `${r.title} (copia)`, mine: true, draft: false, history: [] }
    upsertMine(c); nav(`/app/mis-recetas/${c.id}/editar`)
  }
  const doExport = () => {
    const blob = new Blob([exportData()], { type: 'application/json' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `recetario-${new Date().toISOString().slice(0, 10)}.json`; a.click()
    URL.revokeObjectURL(a.href)
  }
  const doImport = async (f?: File) => {
    if (!f) return
    try { importData(await f.text()); setNote('Importación completada.') } catch { setNote('El archivo no es un recetario válido.') }
    setTimeout(() => setNote(''), 3000)
  }

  return (
    <div className="mine">
      <header className="ex-head">
        <div className="spread">
          <span className="kicker accent num">03</span>
          <span className="kicker muted num">{mine.length} escritas · {saved.length} guardadas · {favorites.length} favoritas</span>
        </div>
        <h1 className="display ex-title">Mis recetas</h1>
        <div className="row wrap" style={{ marginTop: 8 }}>
          <Link to="/app/mis-recetas/nueva" className="btn solid"><IconPlus /> Nueva receta</Link>
          <button className="btn" onClick={doExport}>Exportar recetario</button>
          <button className="btn" onClick={() => file.current?.click()}>Importar</button>
          <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => { void doImport(e.target.files?.[0]); e.target.value = '' }} />
          <span className="small accent" role="status">{note}</span>
        </div>
      </header>

      <div className="tabbar bb bt" role="tablist">
        {TABS.map((t, i) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className="tabbtn" onClick={() => setTab(t.id)}>
            <span className="num accent">{String(i + 1).padStart(2, '0')}</span> {t.label}
          </button>
        ))}
      </div>

      {tab === 'colecciones' && (
        <div className="cols">
          <ul className="col-list">
            {collections.map((c) => (
              <li key={c.id} className="row spread">
                <button className="col-name" aria-pressed={cid === c.id} onClick={() => setCid(c.id)}>
                  <span className="display">{c.name}</span> <span className="kicker muted num">{c.recipeIds.length}</span>
                </button>
                <span className="row" style={{ gap: 2 }}>
                  <button className="btn icon sm quiet" style={{ border: 0 }} aria-label={`Renombrar ${c.name}`} onClick={() => { const n = prompt('Nuevo nombre', c.name); if (n?.trim()) renameCollection(c.id, n.trim()) }}><IconEdit /></button>
                  <button className="btn icon sm quiet" style={{ border: 0 }} aria-label={`Eliminar ${c.name}`} onClick={() => { if (confirm(`¿Eliminar la colección "${c.name}"? Las recetas no se borran.`)) { removeCollection(c.id); if (cid === c.id) setCid(null) } }}><IconTrash /></button>
                </span>
              </li>
            ))}
          </ul>
          <form className="row" onSubmit={(e) => { e.preventDefault(); if (newName.trim()) { setCid(addCollection(newName.trim())); setNewName('') } }}>
            <input className="input" placeholder="Nombre de la nueva colección" value={newName} onChange={(e) => setNewName(e.target.value)} aria-label="Nombre de la nueva colección" />
            <button className="btn" type="submit"><IconPlus /> Crear</button>
          </form>
          {!collections.length && <p className="muted" style={{ marginTop: 16 }}>Agrupa recetas por menú, ocasión o proyecto: «Navidad», «Para cocinar entre semana»…</p>}
        </div>
      )}

      {list.length === 0 && tab !== 'colecciones' ? (
        <div className="empty">
          <p className="display" style={{ fontSize: 'clamp(32px,5vw,72px)' }}>{tab === 'mias' ? 'Todavía no has escrito ninguna.' : 'Aquí aún no hay nada.'}</p>
          <p className="muted">{tab === 'mias' ? 'Empieza desde cero, duplica una receta de la biblioteca o impórtala desde un texto.' : 'Guarda recetas desde la biblioteca para reunirlas aquí.'}</p>
          <div className="row wrap" style={{ marginTop: 16 }}><Link className="btn" to="/app/explorar">Explorar la biblioteca</Link><Link className="btn solid" to="/app/mis-recetas/nueva">Nueva receta</Link></div>
        </div>
      ) : (
        <ol className="rows">
          {list.map((r, i) => (
            <li key={r.id} className="rrow">
              <span className="kicker accent num rrow-n">{String(i + 1).padStart(2, '0')}</span>
              <Link to={`/app/receta/${r.id}`} className="rrow-ph"><Photo recipe={r} ratio="1 / 1" /></Link>
              <div className="rrow-main">
                <Link to={`/app/receta/${r.id}`}><h3 className="display rrow-t">{r.title}</h3></Link>
                <p className="small muted num">
                  {r.category} · {fmtDuration(totalMin(r))} · {DIFFICULTY_LABEL[r.difficulty]}{r.draft ? ' · BORRADOR' : ''}{r.mine ? '' : ' · biblioteca'}
                </p>
              </div>
              <div className="rrow-act">
                {tab === 'colecciones' && cid && <button className="btn icon sm quiet" aria-label="Quitar de la colección" onClick={() => toggleInCollection(cid, r.id)}><IconClose /></button>}
                <button className="btn icon sm quiet" aria-label="Favorita" aria-pressed={favorites.includes(r.id)} onClick={() => toggleFavorite(r.id)}><IconHeart on={favorites.includes(r.id)} /></button>
                <button className="btn icon sm quiet" aria-label="Duplicar" onClick={() => duplicate(r)}><IconCopy /></button>
                {r.mine ? (
                  <>
                    <Link className="btn icon sm quiet" aria-label="Editar" to={`/app/mis-recetas/${r.id}/editar`}><IconEdit /></Link>
                    <button className="btn icon sm quiet" aria-label="Eliminar" onClick={() => { if (confirm(`¿Eliminar "${r.title}"?`)) deleteMine(r.id) }}><IconTrash /></button>
                  </>
                ) : saved.some((s) => s.id === r.id) ? (
                  <button className="btn sm quiet" onClick={() => toggleSaved(r.id)}>Quitar</button>
                ) : null}
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
