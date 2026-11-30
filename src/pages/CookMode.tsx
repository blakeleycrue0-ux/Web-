import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { useRecipe } from '../data'
import { useStore, saveSession, endSession, setServings } from '../lib/store'
import { formatQty, pluralUnit, scaleIngredient, fmtClock } from '../lib/scale'
import { timerApi, useTimers, remaining, unlockAudio } from '../lib/timers'
import { createVoice, voiceSupported, type VoiceCommand, type VoiceEngine } from '../lib/voice'
import { IconClose, IconArrow, IconArrowLeft, IconTimer, IconFlame, IconSpark, IconMic } from '../components/Icons'
import { Assistant } from './Assistant'

export function CookMode() {
  const { id } = useParams()
  const r = useRecipe(id)
  const nav = useNavigate()
  const sessions = useStore((s) => s.sessions)
  const servingsMap = useStore((s) => s.servings)
  const session = sessions.find((s) => s.recipeId === id)
  const [step, setStep] = useState(session?.step ?? 0)
  const [dir, setDir] = useState(1)
  const [help, setHelp] = useState(false)
  const [wake, setWake] = useState<'on' | 'off' | 'na'>('off')
  const [voiceOn, setVoiceOn] = useState(false)
  const [voiceMsg, setVoiceMsg] = useState('')
  const voice = useRef<VoiceEngine | null>(null)
  const { timers, now } = useTimers()

  const servings = r ? servingsMap[r.id] ?? r.servings : 1
  const total = r?.steps.length ?? 0

  const go = useCallback((d: 1 | -1) => {
    setDir(d); setStep((s) => Math.min(Math.max(s + d, 0), Math.max(total - 1, 0)))
  }, [total])

  // persistencia de la sesión
  useEffect(() => {
    if (!r) return
    saveSession({ recipeId: r.id, step, servings, startedAt: session?.startedAt ?? Date.now(), checked: session?.checked ?? [] })
  }, [step]) // eslint-disable-line react-hooks/exhaustive-deps

  // teclado
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest('input,textarea,select')) return
      if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') { e.preventDefault(); go(1) }
      if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); go(-1) }
      if (e.key === 'Escape') setHelp(false)
    }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [go])

  // pantalla activa
  useEffect(() => {
    let lock: WakeLockSentinel | null = null
    let dead = false
    const req = async () => {
      if (!('wakeLock' in navigator)) { setWake('na'); return }
      try { lock = await navigator.wakeLock.request('screen'); if (!dead) setWake('on'); lock.addEventListener('release', () => !dead && setWake('off')) } catch { setWake('off') }
    }
    void req()
    const vis = () => { if (document.visibilityState === 'visible') void req() }
    document.addEventListener('visibilitychange', vis)
    return () => { dead = true; document.removeEventListener('visibilitychange', vis); void lock?.release() }
  }, [])

  const stepTimers = useMemo(() => timers, [timers])
  const cur = r?.steps[step]

  const startStepTimer = useCallback(() => {
    if (!r || !cur?.timer) return
    unlockAudio()
    const existing = timers.find((t) => t.label === `${step + 1} · ${cur.title}`)
    if (existing) existing.end ? timerApi.pause(existing.id) : timerApi.start(existing.id)
    else timerApi.add(`${step + 1} · ${cur.title}`, cur.timer)
  }, [r, cur, step, timers])

  // voz
  const onCmd = useCallback((c: VoiceCommand, heard: string) => {
    setVoiceMsg(`«${heard}»`)
    if (c === 'next') go(1)
    if (c === 'prev') go(-1)
    if (c === 'timer-start' || c === 'timer-stop') startStepTimer()
    if (c === 'repeat' && 'speechSynthesis' in window && cur) { speechSynthesis.cancel(); speechSynthesis.speak(Object.assign(new SpeechSynthesisUtterance(`${cur.title}. ${cur.text}`), { lang: 'es-ES' })) }
  }, [go, startStepTimer, cur])
  const cmdRef = useRef(onCmd); cmdRef.current = onCmd
  const toggleVoice = () => {
    if (voiceOn) { voice.current?.stop(); return }
    voice.current ??= createVoice((c, h) => cmdRef.current(c, h), (on, err) => { setVoiceOn(on); if (err) setVoiceMsg(err) })
    voice.current?.start()
  }
  useEffect(() => () => voice.current?.stop(), [])

  if (!r) return (
    <div className="ck"><div className="empty" style={{ padding: 48 }}><p className="display" style={{ fontSize: 32 }}>Receta no encontrada</p><Link className="link" to="/app/explorar">Volver</Link></div></div>
  )

  const used = (cur?.uses ?? []).map((i) => ({ i, ing: r.ingredients[i] })).filter((x) => x.ing)
  const finished = step >= total - 1
  const myTimer = timers.find((t) => t.label === `${step + 1} · ${cur?.title}`)
  const ringing = timers.filter((t) => t.done)
  const pct = ((step + 1) / total) * 100

  return (
    <div className="ck">
      <header className="ck-top">
        <button className="ck-x" aria-label="Salir del modo cocina" onClick={() => nav(`/app/receta/${r.id}`)}><IconClose width={20} height={20} /></button>
        <div className="ck-title">
          <p className="ck-recipe">{r.title}</p>
          <p className="ck-count num">Paso {step + 1} de {total}</p>
        </div>
        <span className="grow" />
        <div className="stepper" role="group" aria-label="Raciones">
          <button className="btn icon sm quiet" aria-label="Menos raciones" onClick={() => setServings(r.id, Math.max(1, servings - 1))}>−</button>
          <span className="num small"><b>{servings}</b> rac.</span>
          <button className="btn icon sm quiet" aria-label="Más raciones" onClick={() => setServings(r.id, servings + 1)}>+</button>
        </div>
        <button className="btn sm quiet ck-voice" aria-pressed={voiceOn} onClick={toggleVoice} disabled={!voiceSupported} title={voiceSupported ? 'Controla con tu voz: «siguiente», «anterior», «repetir», «iniciar temporizador»' : 'Tu navegador no ofrece reconocimiento de voz'}><IconMic width={16} height={16} /> {voiceOn ? 'Escuchando' : 'Voz'}</button>
        <button className="btn sm ck-ask" onClick={() => setHelp((h) => !h)} aria-expanded={help}><IconSpark width={16} height={16} /> Asistente</button>
      </header>
      <div className="ck-bar" role="progressbar" aria-valuemin={1} aria-valuemax={total} aria-valuenow={step + 1} aria-label="Progreso de la receta"><i style={{ width: `${pct}%` }} /></div>
      {voiceMsg && <p className="muted small ck-voicemsg" role="status">{voiceMsg}</p>}
      {ringing.length > 0 && <div className="ck-alarm" role="alert">Temporizador terminado</div>}

      <main className="ck-main">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={step} className={`ck-step ${cur?.photo ? 'has-photo' : ''}`} initial={{ opacity: 0, x: dir * 28 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: dir * -28 }} transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}>
            {cur?.photo && (<figure className="ck-photo"><img src={`${import.meta.env.BASE_URL}photos/${cur.photo}`} alt={`${cur.title}: ${r.title}`} /></figure>)}
            <section className="ck-col ck-instr">
              <p className="ck-kicker"><span className="num">{step + 1}</span> Paso</p>
              <h1 className="ck-h">{cur?.title}</h1>
              <p className="ck-text">{cur?.text}</p>
              {cur?.temp && <p className="ck-temp num"><IconFlame width={18} height={18} /> {cur.temp.c} °C{cur.temp.label ? ` · ${cur.temp.label}` : ''}</p>}
            </section>
            <aside className="ck-col ck-side">
              {used.length > 0 && (
                <div className="ck-ings">
                  <h2 className="ck-sh">Ingredientes de este paso</h2>
                  <ul>
                    {used.map(({ i, ing }) => {
                      const s2 = scaleIngredient(ing, r.servings, servings); const q = formatQty(s2.q, s2.u)
                      return <li key={i}><b className="num">{q.qty}{pluralUnit(q.unit, q.qty) ? ` ${pluralUnit(q.unit, q.qty)}` : ''}</b><span>{ing.name}{ing.note ? <em> · {ing.note}</em> : null}</span></li>
                    })}
                  </ul>
                </div>
              )}
              {cur?.timer ? (
                <div className={`ck-timer ${myTimer?.done ? 'done' : ''}`}>
                  <h2 className="ck-sh"><IconTimer width={16} height={16} /> Temporizador</h2>
                  <p className="ck-clock num">{fmtClock(myTimer ? remaining(myTimer, now) : cur.timer)}</p>
                  <button className="btn solid" onClick={startStepTimer}>{myTimer ? (myTimer.done ? 'Terminado' : myTimer.end ? 'Pausar' : 'Reanudar') : 'Iniciar temporizador'}</button>
                </div>
              ) : null}
            </aside>
          </motion.div>
        </AnimatePresence>

        {timers.length > 0 && (
          <ul className="ck-timers" aria-label="Temporizadores en marcha">
            {timers.map((t) => { const left = remaining(t, now); return (
              <li key={t.id} className={t.done ? 'done' : ''}>
                <span className="ck-tl">{t.label}</span>
                <b className="num">{t.done ? '¡Listo!' : fmtClock(left)}</b>
                <i style={{ transform: `scaleX(${t.done ? 1 : 1 - left / t.total})` }} />
                {t.done ? <button className="btn sm" onClick={() => timerApi.remove(t.id)}>Parar</button> : (
                  <span className="row" style={{ gap: 2 }}>
                    <button className="btn sm quiet" onClick={() => (t.end ? timerApi.pause(t.id) : timerApi.start(t.id))}>{t.end ? 'Pausa' : 'Seguir'}</button>
                    <button className="btn sm quiet" aria-label="Añadir un minuto" onClick={() => timerApi.adjust(t.id, 60)}>+1 min</button>
                    <button className="btn icon sm quiet" aria-label="Quitar temporizador" onClick={() => timerApi.remove(t.id)}><IconClose width={14} height={14} /></button>
                  </span>
                )}
              </li>
            ) })}
          </ul>
        )}
      </main>

      <footer className="ck-foot">
        <ol className="ck-dots" aria-label="Pasos">
          {r.steps.map((_, i) => (<li key={i}><button aria-label={`Ir al paso ${i + 1}`} aria-current={i === step} data-done={i < step} onClick={() => { setDir(i > step ? 1 : -1); setStep(i) }} /></li>))}
        </ol>
        <div className="ck-nav">
          <button className="btn ck-prev" onClick={() => go(-1)} disabled={step === 0}><IconArrowLeft width={18} height={18} /> Anterior</button>
          {finished ? (
            <button className="btn solid ck-next" onClick={() => { endSession(r.id); nav(`/app/receta/${r.id}`) }}>Terminar receta</button>
          ) : (
            <button className="btn solid ck-next" onClick={() => go(1)}>Siguiente <IconArrow width={18} height={18} /></button>
          )}
        </div>
      </footer>

      {help && (
        <aside className="ck-help" aria-label="Asistente">
          <div className="spread"><span className="kicker accent">Asistente · paso {step + 1}</span><button className="btn icon sm quiet" aria-label="Cerrar asistente" onClick={() => setHelp(false)}><IconClose width={16} height={16} /></button></div>
          <Assistant embedded recipeId={r.id} step={step} />
        </aside>
      )}
    </div>
  )
}
