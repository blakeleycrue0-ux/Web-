import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useRecipe } from '../data'
import { upsertMine, uid, deleteMine } from '../lib/store'
import { CATEGORIES, DIFFICULTY_LABEL, type Recipe, type Ingredient, type Step } from '../types'
import { IconUp, IconDown, IconTrash, IconPlus, IconImage, IconSpark } from '../components/Icons'
import { aiStatus, importRecipe } from '../lib/ai'

const ALLERGENS = ['Gluten', 'Crustáceos', 'Huevo', 'Pescado', 'Cacahuetes', 'Soja', 'Lácteos', 'Frutos de cáscara', 'Apio', 'Mostaza', 'Sésamo', 'Sulfitos', 'Altramuces', 'Moluscos']
const UNITS = ['g', 'kg', 'ml', 'l', 'ud', 'cda', 'cdta', 'pizca', 'diente', 'hoja', 'rama', 'loncha', 'manojo', 'puñado', 'sobre', 'lata']
const SECTIONS = [['01', 'Información'], ['02', 'Ingredientes'], ['03', 'Elaboración'], ['04', 'Detalles técnicos']] as const

const blank = (): Recipe => ({
  id: uid(), title: '', description: '', category: CATEGORIES[0], region: '', difficulty: 1, servings: 4, prepMin: 15, cookMin: 0, restMin: 0,
  ingredients: [{ q: null, u: 'g', name: '' }], steps: [{ title: '', text: '' }], tools: [], techniques: [], allergens: [], notes: '', storage: '',
  sources: [{ name: 'Receta propia' }], verified: true, mine: true, draft: true, photo: null,
})

function move<T>(arr: T[], i: number, d: -1 | 1) {
  const j = i + d
  if (j < 0 || j >= arr.length) return arr
  const c = [...arr]; [c[i], c[j]] = [c[j], c[i]]; return c
}

async function resizeImage(file: File, max = 1400): Promise<string> {
  const bmp = await createImageBitmap(file)
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  return c.toDataURL('image/jpeg', 0.82)
}

export function Editor() {
  const { id } = useParams()
  const existing = useRecipe(id)
  const nav = useNavigate()
  const [r, setR] = useState<Recipe>(() => (existing ? structuredClone(existing) : blank()))
  const [saved, setSaved] = useState<'' | 'borrador' | 'publicada'>('')
  const [imp, setImp] = useState('')
  const [impMsg, setImpMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [ai, setAi] = useState<boolean | null>(null)
  const first = useRef(true)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => { void aiStatus().then((s) => setAi(s.configured)).catch(() => setAi(false)) }, [])
  useEffect(() => { document.title = r.title ? `Editar · ${r.title}` : 'Nueva receta'; return () => { document.title = 'Gastronomía' } }, [r.title])

  // guardado automático de borradores
  useEffect(() => {
    if (first.current) { first.current = false; return }
    if (!r.title.trim() && r.ingredients.every((i) => !i.name) && r.steps.every((s) => !s.text)) return
    const t = setTimeout(() => { upsertMine({ ...r, title: r.title.trim() || 'Receta sin título' }); setSaved('borrador') }, 700)
    return () => clearTimeout(t)
  }, [r])

  const set = <K extends keyof Recipe>(k: K, v: Recipe[K]) => setR((p) => ({ ...p, [k]: v }))
  const setIng = (i: number, patch: Partial<Ingredient>) => setR((p) => ({ ...p, ingredients: p.ingredients.map((x, k) => (k === i ? { ...x, ...patch } : x)) }))
  const setStep = (i: number, patch: Partial<Step>) => setR((p) => ({ ...p, steps: p.steps.map((x, k) => (k === i ? { ...x, ...patch } : x)) }))

  const problems = useMemo(() => {
    const p: string[] = []
    if (!r.title.trim()) p.push('Falta el nombre')
    if (!r.ingredients.some((i) => i.name.trim())) p.push('Añade al menos un ingrediente')
    if (!r.steps.some((s) => s.text.trim())) p.push('Describe al menos un paso')
    return p
  }, [r])

  const publish = () => {
    if (problems.length) return
    const clean: Recipe = {
      ...r, title: r.title.trim(), draft: false,
      ingredients: r.ingredients.filter((i) => i.name.trim()),
      steps: r.steps.filter((s) => s.text.trim()).map((s) => ({ ...s, title: s.title.trim() || 'Paso' })),
    }
    upsertMine(clean); setSaved('publicada'); nav(`/app/receta/${clean.id}`)
  }

  const doImport = async () => {
    setBusy(true); setImpMsg('')
    try {
      const rec = await importRecipe({ text: imp })
      setR((p) => ({ ...p, ...rec, id: p.id, mine: true, draft: true, sources: [{ name: 'Importada con IA', note: 'Revisa cantidades y pasos antes de publicar.' }], verified: false, verifyNote: 'Importada automáticamente; sin revisar.' }))
      setImpMsg('Receta importada. Revisa cada bloque antes de publicarla.'); setImp('')
    } catch (e) { setImpMsg(e instanceof Error ? e.message : 'No se pudo importar') } finally { setBusy(false) }
  }

  return (
    <div className="editor">
      <header className="ex-head">
        <div className="spread"><span className="kicker accent num">03 · {existing ? 'Editar' : 'Nueva'}</span><span className="kicker muted" role="status">{saved === 'borrador' ? 'Borrador guardado' : saved === 'publicada' ? 'Publicada' : ''}</span></div>
        <h1 className="display ex-title">{r.title || (existing ? 'Receta' : 'Nueva receta')}</h1>
      </header>

      <div className="ed-grid">
        <nav className="ed-index" aria-label="Bloques">
          {SECTIONS.map(([n, l]) => (<a key={n} href={`#ed-${n}`} className="ed-i"><span className="accent num">{n}</span> {l}</a>))}
          <div className="ed-actions">
            <button className="btn solid" onClick={publish} disabled={problems.length > 0}>{r.draft === false || existing?.draft === false ? 'Guardar cambios' : 'Publicar receta'}</button>
            {problems.length > 0 && <p className="small muted">{problems.join(' · ')}</p>}
            {existing && <button className="btn quiet sm" onClick={() => { if (confirm('¿Eliminar esta receta?')) { deleteMine(r.id); nav('/app/mis-recetas') } }}>Eliminar</button>}
          </div>
        </nav>

        <div className="ed-main">
          <section className="ed-sec" id="ed-00">
            <h2 className="kicker"><IconSpark width={14} height={14} /> Importar con IA</h2>
            <p className="small muted">Pega el texto de una receta (de un correo, una web o tus apuntes) y el asistente la estructurará. {ai === false && 'La IA no está activada en este servidor: ver «Qué falta para activarla» en el Asistente.'}</p>
            <textarea className="textarea" rows={3} value={imp} onChange={(e) => setImp(e.target.value)} placeholder="Pega aquí el texto de la receta…" disabled={ai === false} aria-label="Texto de la receta a importar" />
            <div className="row"><button className="btn" onClick={doImport} disabled={!ai || busy || imp.trim().length < 20}>{busy ? 'Importando…' : 'Estructurar receta'}</button><span className="small muted" role="status">{impMsg}</span></div>
          </section>

          <section className="ed-sec" id="ed-01">
            <h2 className="ed-h"><span className="accent num">01</span> Información</h2>
            <label className="field"><span>Nombre</span><input className="input ed-title" value={r.title} onChange={(e) => set('title', e.target.value)} placeholder="Nombre del plato" /></label>
            <label className="field"><span>Descripción</span><textarea className="textarea" rows={3} value={r.description} onChange={(e) => set('description', e.target.value)} /></label>
            <div className="ed-row">
              <label className="field"><span>Categoría</span><select className="select" value={r.category} onChange={(e) => set('category', e.target.value)}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></label>
              <label className="field"><span>Región / origen</span><input className="input" value={r.region ?? ''} onChange={(e) => set('region', e.target.value)} /></label>
              <label className="field"><span>Dificultad</span><select className="select" value={r.difficulty} onChange={(e) => set('difficulty', Number(e.target.value) as Recipe['difficulty'])}>{([1, 2, 3] as const).map((d) => <option key={d} value={d}>{DIFFICULTY_LABEL[d]}</option>)}</select></label>
            </div>
            <div className="ed-row four">
              <label className="field"><span>Raciones</span><input className="input num" type="number" min={1} value={r.servings} onChange={(e) => set('servings', Math.max(1, Number(e.target.value)))} /></label>
              <label className="field"><span>Preparación (min)</span><input className="input num" type="number" min={0} value={r.prepMin} onChange={(e) => set('prepMin', Math.max(0, Number(e.target.value)))} /></label>
              <label className="field"><span>Cocción (min)</span><input className="input num" type="number" min={0} value={r.cookMin} onChange={(e) => set('cookMin', Math.max(0, Number(e.target.value)))} /></label>
              <label className="field"><span>Reposo (min)</span><input className="input num" type="number" min={0} value={r.restMin ?? 0} onChange={(e) => set('restMin', Math.max(0, Number(e.target.value)))} /></label>
            </div>
            <p className="small muted num">Tiempo total: {r.prepMin + r.cookMin + (r.restMin ?? 0)} min</p>
            <div className="ed-photo">
              {r.photo ? <img src={r.photo.file} alt="Fotografía de la receta" /> : <div className="ed-photo-empty muted small">Sin fotografía</div>}
              <div className="row wrap">
                <button className="btn" onClick={() => fileRef.current?.click()}><IconImage /> {r.photo ? 'Cambiar fotografía' : 'Añadir fotografía'}</button>
                {r.photo && <button className="btn quiet" onClick={() => set('photo', null)}>Quitar</button>}
                <input ref={fileRef} type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) set('photo', { file: await resizeImage(f), credit: 'Fotografía propia', license: 'Propia', sourceUrl: '' }); e.target.value = '' }} />
              </div>
            </div>
          </section>

          <section className="ed-sec" id="ed-02">
            <h2 className="ed-h"><span className="accent num">02</span> Ingredientes</h2>
            <ul className="ed-list">
              {r.ingredients.map((ing, i) => (
                <li key={i} className="ed-ing">
                  <input className="input num" inputMode="decimal" aria-label={`Cantidad del ingrediente ${i + 1}`} placeholder="Cant." value={ing.q ?? ''} onChange={(e) => { const v = e.target.value.replace(',', '.'); setIng(i, { q: v === '' ? null : Number.isNaN(Number(v)) ? ing.q : Number(v) }) }} />
                  <select className="select" aria-label="Unidad" value={ing.u} onChange={(e) => setIng(i, { u: e.target.value })}>{UNITS.map((u) => <option key={u}>{u}</option>)}</select>
                  <input className="input" aria-label="Ingrediente" placeholder="Ingrediente" value={ing.name} onChange={(e) => setIng(i, { name: e.target.value })} />
                  <input className="input" aria-label="Nota" placeholder="Nota (opcional)" value={ing.note ?? ''} onChange={(e) => setIng(i, { note: e.target.value })} />
                  <input className="input" aria-label="Grupo" placeholder="Grupo (p. ej. Masa)" value={ing.group ?? ''} onChange={(e) => setIng(i, { group: e.target.value || undefined })} />
                  <span className="row" style={{ gap: 0 }}>
                    <button className="btn icon sm quiet" style={{ border: 0 }} aria-label="Subir" onClick={() => set('ingredients', move(r.ingredients, i, -1))}><IconUp /></button>
                    <button className="btn icon sm quiet" style={{ border: 0 }} aria-label="Bajar" onClick={() => set('ingredients', move(r.ingredients, i, 1))}><IconDown /></button>
                    <button className="btn icon sm quiet" style={{ border: 0 }} aria-label="Eliminar ingrediente" onClick={() => set('ingredients', r.ingredients.length > 1 ? r.ingredients.filter((_, k) => k !== i) : r.ingredients)}><IconTrash /></button>
                  </span>
                </li>
              ))}
            </ul>
            <button className="btn" onClick={() => set('ingredients', [...r.ingredients, { q: null, u: 'g', name: '', group: r.ingredients[r.ingredients.length - 1]?.group }])}><IconPlus /> Añadir ingrediente</button>
          </section>

          <section className="ed-sec" id="ed-03">
            <h2 className="ed-h"><span className="accent num">03</span> Elaboración</h2>
            <ol className="ed-list">
              {r.steps.map((s, i) => (
                <li key={i} className="ed-step">
                  <span className="step-n serif num">{String(i + 1).padStart(2, '0')}</span>
                  <div className="ed-step-f">
                    <input className="input" aria-label={`Título del paso ${i + 1}`} placeholder="Acción (p. ej. Elaborar el roux)" value={s.title} onChange={(e) => setStep(i, { title: e.target.value })} />
                    <textarea className="textarea" rows={3} aria-label={`Texto del paso ${i + 1}`} placeholder="Describe el paso" value={s.text} onChange={(e) => setStep(i, { text: e.target.value })} />
                    <div className="ed-row">
                      <label className="field"><span>Temporizador (min)</span><input className="input num" type="number" min={0} value={s.timer ? Math.round(s.timer / 60) : ''} onChange={(e) => setStep(i, { timer: e.target.value ? Number(e.target.value) * 60 : undefined })} /></label>
                      <label className="field"><span>Temperatura (°C)</span><input className="input num" type="number" min={0} value={s.temp?.c ?? ''} onChange={(e) => setStep(i, { temp: e.target.value ? { c: Number(e.target.value) } : undefined })} /></label>
                      <span className="row" style={{ alignSelf: 'end', gap: 0 }}>
                        <button className="btn icon sm quiet" style={{ border: 0 }} aria-label="Subir paso" onClick={() => set('steps', move(r.steps, i, -1))}><IconUp /></button>
                        <button className="btn icon sm quiet" style={{ border: 0 }} aria-label="Bajar paso" onClick={() => set('steps', move(r.steps, i, 1))}><IconDown /></button>
                        <button className="btn icon sm quiet" style={{ border: 0 }} aria-label="Eliminar paso" onClick={() => set('steps', r.steps.length > 1 ? r.steps.filter((_, k) => k !== i) : r.steps)}><IconTrash /></button>
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
            <button className="btn" onClick={() => set('steps', [...r.steps, { title: '', text: '' }])}><IconPlus /> Añadir paso</button>
          </section>

          <section className="ed-sec" id="ed-04">
            <h2 className="ed-h"><span className="accent num">04</span> Detalles técnicos</h2>
            <label className="field"><span>Utensilios (separados por comas)</span><input className="input" value={r.tools.join(', ')} onChange={(e) => set('tools', e.target.value.split(',').map((x) => x.trim()).filter(Boolean))} /></label>
            <label className="field"><span>Técnicas (separadas por comas)</span><input className="input" value={r.techniques.join(', ')} onChange={(e) => set('techniques', e.target.value.split(',').map((x) => x.trim()).filter(Boolean))} /></label>
            <fieldset>
              <legend className="kicker muted" style={{ marginBottom: 8 }}>Alérgenos</legend>
              <div className="chips">
                {ALLERGENS.map((a) => (<button key={a} type="button" className="chip" aria-pressed={r.allergens.includes(a)} onClick={() => set('allergens', r.allergens.includes(a) ? r.allergens.filter((x) => x !== a) : [...r.allergens, a])}>{a}</button>))}
              </div>
            </fieldset>
            <label className="field"><span>Observaciones</span><textarea className="textarea" rows={3} value={r.notes ?? ''} onChange={(e) => set('notes', e.target.value)} /></label>
            <label className="field"><span>Conservación</span><input className="input" value={r.storage ?? ''} onChange={(e) => set('storage', e.target.value)} /></label>
            <label className="field"><span>Fuente original</span><input className="input" value={r.sources[0]?.name ?? ''} onChange={(e) => set('sources', [{ ...(r.sources[0] ?? { name: '' }), name: e.target.value }])} /></label>
            {existing?.history && existing.history.length > 0 && (
              <div>
                <h3 className="kicker muted" style={{ marginBottom: 8 }}>Historial de modificaciones</h3>
                <ul className="small muted">{[...existing.history].reverse().map((h, k) => <li key={k} className="num">{new Date(h.at).toLocaleString('es-ES')} — versión anterior: «{h.title}»</li>)}</ul>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
