import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useRecipe, useRecipes } from '../data'
import { useStore, saveConversation, uid, upsertMine, type Conversation } from '../lib/store'
import { aiStatus, streamChat, importRecipe, type AiStatus } from '../lib/ai'
import { IconArrow, IconImage, IconClose, IconPlus } from '../components/Icons'
import type { Recipe } from '../types'

const IDEAS = [
  '¿Por qué se me ha cortado la mayonesa?',
  '¿Cómo recupero una bechamel con grumos?',
  '¿Qué puedo cocinar con huevos, patatas y un poco de jamón?',
  'Explícame cómo hacer un fondo oscuro.',
]

async function fileToB64(f: File): Promise<{ mediaType: string; data: string }> {
  const bmp = await createImageBitmap(f)
  const k = Math.min(1, 1568 / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  return { mediaType: 'image/jpeg', data: c.toDataURL('image/jpeg', 0.85).split(',')[1] }
}

export function Assistant({ embedded = false, recipeId, step }: { embedded?: boolean; recipeId?: string; step?: number } = {}) {
  const [sp] = useSearchParams()
  const nav = useNavigate()
  const all = useRecipes()
  const mine = useStore((s) => s.mine)
  const conversations = useStore((s) => s.conversations)
  const [status, setStatus] = useState<AiStatus | null>(null)
  const [statusErr, setStatusErr] = useState(false)
  const [conv, setConv] = useState<Conversation>(() => ({ id: uid(), title: 'Nueva conversación', messages: [], updatedAt: Date.now() }))
  const [input, setInput] = useState('')
  const [ctxId, setCtxId] = useState<string>(recipeId ?? sp.get('receta') ?? '')
  const [useMine, setUseMine] = useState(true)
  const [img, setImg] = useState<{ mediaType: string; data: string; url: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const abort = useRef<AbortController | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const ctxRecipe = useRecipe(ctxId || undefined)
  const sentQ = useRef(false)

  useEffect(() => { aiStatus().then(setStatus).catch(() => setStatusErr(true)) }, [])
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' }) }, [conv.messages])

  const ready = status?.configured === true

  const send = async (text: string) => {
    const t = text.trim()
    if (!t || busy) return
    setErr(''); setBusy(true); setInput('')
    const userMsg = { role: 'user' as const, content: t, at: Date.now() }
    const base: Conversation = { ...conv, title: conv.messages.length ? conv.title : t.slice(0, 60), recipeId: ctxId || undefined, messages: [...conv.messages, userMsg, { role: 'assistant', content: '', at: Date.now() }] }
    setConv(base)
    const ac = new AbortController(); abort.current = ac
    let acc = ''
    try {
      for await (const chunk of streamChat(
        [...conv.messages, userMsg].map((m) => ({ role: m.role, content: m.content })),
        {
          recipe: ctxRecipe ? { title: ctxRecipe.title, servings: ctxRecipe.servings, ingredients: ctxRecipe.ingredients, steps: ctxRecipe.steps, allergens: ctxRecipe.allergens, notes: ctxRecipe.notes } : undefined,
          mine: useMine ? mine.map((m) => ({ id: m.id, title: m.title })) : undefined, step,
        },
        img ? { mediaType: img.mediaType, data: img.data } : undefined, ac.signal,
      )) {
        acc += chunk
        setConv((c) => ({ ...c, messages: c.messages.map((m, i) => (i === c.messages.length - 1 ? { ...m, content: acc } : m)) }))
      }
      const final: Conversation = { ...base, messages: base.messages.map((m, i) => (i === base.messages.length - 1 ? { ...m, content: acc } : m)), updatedAt: Date.now() }
      setConv(final); saveConversation(final); setImg(null)
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setErr((e as Error).message)
      setConv((c) => ({ ...c, messages: c.messages.filter((m, i) => !(i === c.messages.length - 1 && m.role === 'assistant' && !m.content)) }))
    } finally { setBusy(false); abort.current = null }
  }

  useEffect(() => {
    const q = sp.get('q')
    if (q && ready && !sentQ.current) { sentQ.current = true; void send(q) }
  }, [ready]) // eslint-disable-line react-hooks/exhaustive-deps

  const toRecipe = async (content: string) => {
    setBusy(true); setErr('')
    try {
      const rec = await importRecipe({ text: content })
      const r: Recipe = {
        ingredients: [], steps: [], tools: [], techniques: [], allergens: [], description: '', title: 'Receta del asistente', category: 'Internacional', difficulty: 1, servings: 4, prepMin: 15, cookMin: 0,
        ...(rec as Partial<Recipe>), id: uid(), mine: true, draft: true, sources: [{ name: 'Conversación con el asistente', note: 'Revisa cantidades y pasos antes de publicar.' }], verified: false, verifyNote: 'Generada por IA; sin revisar.', photo: null,
      }
      upsertMine(r); nav(`/app/mis-recetas/${r.id}/editar`)
    } catch (e) { setErr((e as Error).message) } finally { setBusy(false) }
  }

  const recent = useMemo(() => conversations.slice(0, 12), [conversations])

  return (
    <div className={`assistant ${embedded ? 'embedded' : ''}`}>
      {!embedded && (
        <header className="ex-head">
          <div className="spread"><span className="kicker accent num">04</span><span className="kicker muted">{ready ? `Conectado · ${status?.model}` : 'Sin conectar'}</span></div>
          <h1 className="display ex-title">Asistente</h1>
        </header>
      )}

      {!ready && (
        <div className="as-notice">
          <h2 className="kicker accent">{statusErr ? 'El servidor del asistente no está en marcha' : 'Qué falta para activarla'}</h2>
          {statusErr ? (
            <ol className="as-steps small">
              <li>En una terminal del proyecto, ejecuta <code>npm run server</code>.</li>
              <li>Recarga esta página.</li>
            </ol>
          ) : (
            <ol className="as-steps small">
              <li>Crea una clave de API de Anthropic (console.anthropic.com).</li>
              <li>Copia <code>.env.example</code> a <code>.env</code> y escribe la clave en <code>ANTHROPIC_API_KEY</code>.</li>
              <li>Reinicia el servidor: <code>npm run server</code>. La clave solo la lee el servidor, nunca el navegador.</li>
            </ol>
          )}
          <p className="small muted">Hasta entonces el asistente no responde: no hay respuestas simuladas.</p>
        </div>
      )}

      <div className="as-grid">
        {!embedded && (
          <aside className="as-side">
            <button className="btn" onClick={() => { setConv({ id: uid(), title: 'Nueva conversación', messages: [], updatedAt: Date.now() }); setErr('') }}><IconPlus /> Nueva conversación</button>
            <ul className="as-hist">
              {recent.map((c) => (
                <li key={c.id}><button className="as-h" aria-current={c.id === conv.id} onClick={() => { setConv(c); setCtxId(c.recipeId ?? '') }}>{c.title}<span className="kicker muted num">{new Date(c.updatedAt).toLocaleDateString('es-ES')}</span></button></li>
              ))}
            </ul>
          </aside>
        )}

        <section className="as-main">
          <div className="as-ctx">
            <label className="field"><span>Contexto de receta</span>
              <select className="select" value={ctxId} onChange={(e) => setCtxId(e.target.value)} disabled={embedded}>
                <option value="">Ninguna</option>
                {all.map((r) => <option key={r.id} value={r.id}>{r.mine ? '· ' : ''}{r.title}</option>)}
              </select>
            </label>
            {!embedded && <button role="checkbox" aria-checked={useMine} className="frow" onClick={() => setUseMine((v) => !v)}><span className="check" data-on={useMine} /><span>Consultar mis recetas</span></button>}
          </div>

          <div className="as-thread" aria-live="polite">
            {conv.messages.length === 0 && (
              <div className="as-empty">
                <p className="display as-hello">¿Qué quieres resolver en la cocina?</p>
                <ul className="as-ideas">{IDEAS.map((q) => (<li key={q}><button className="as-idea" disabled={!ready || busy} onClick={() => void send(q)}><IconArrow /> {q}</button></li>))}</ul>
              </div>
            )}
            {conv.messages.map((m, i) => (
              <div key={i} className={`as-msg ${m.role}`}>
                <span className="kicker muted">{m.role === 'user' ? 'Tú' : 'Asistente'}</span>
                <div className="as-body">{m.content || (busy && i === conv.messages.length - 1 ? '…' : '')}</div>
                {m.role === 'assistant' && m.content && !busy && (
                  <div className="row wrap"><button className="link" onClick={() => void toRecipe(m.content)}>Convertir en receta guardable</button></div>
                )}
              </div>
            ))}
            <div ref={endRef} />
          </div>

          {err && <p className="as-err small" role="alert">{err}</p>}
          {img && <div className="as-img"><img src={img.url} alt="Fotografía adjunta" /><button className="btn icon sm quiet" aria-label="Quitar fotografía" onClick={() => setImg(null)}><IconClose /></button></div>}

          <form className="as-form" onSubmit={(e) => { e.preventDefault(); void send(input) }}>
            <label className="sr" htmlFor="as-in">Mensaje</label>
            <textarea id="as-in" className="textarea as-in" rows={2} value={input} disabled={!ready} placeholder={ready ? 'Pregunta, pide una receta, adapta cantidades…' : 'El asistente no está activado'} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(input) } }} />
            <div className="row">
              <button type="button" className="btn icon quiet" aria-label="Adjuntar fotografía" disabled={!ready} onClick={() => fileRef.current?.click()}><IconImage /></button>
              <input ref={fileRef} type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) { const b = await fileToB64(f); setImg({ ...b, url: URL.createObjectURL(f) }) } e.target.value = '' }} />
              {busy ? <button type="button" className="btn" onClick={() => abort.current?.abort()}>Detener</button> : <button className="btn solid" type="submit" disabled={!ready || !input.trim()}>Enviar <IconArrow /></button>}
            </div>
          </form>
          {!embedded && <p className="small muted">Ante dudas de seguridad alimentaria o alergias, contrasta siempre la respuesta con una fuente oficial. <Link className="link-u" to="/app/explorar">Volver a la biblioteca</Link></p>}
        </section>
      </div>
    </div>
  )
}
