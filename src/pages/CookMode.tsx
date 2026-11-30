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
    <div className="cook"><div className="empty" style={{ padding: 48 }}><p className="display" style={{ fontSize: 56 }}>Receta no encontrada</p><Link className="link" to="/app/explorar">Volver</Link></div></div>
  )

  const used = (cur?.uses ?? []).map((i) => ({ i, ing: r.ingredients[i] })).filter((x) => x.ing)
  const finished = step >= total - 1
  const myTimer = timers.find((t) => t.label === `${step + 1} · ${cur?.title}`)
  const ringing = timers.filter((t) => t.done)

  return (
    <div className="cook">
      <header className="cook-top">
        <button className="cook-x" aria-label="Salir del modo cocina" onClick={() => nav(`/app/receta/${r.id}`)}><IconClose /></button>
        <span className="kicker cook-name">{r.title}</span>
        <span className="grow" />
        <div className="stepper" role="group" aria-label="Raciones">
          <button className="btn icon sm quiet" aria-label="Menos raciones" onClick={() => setServings(r.id, Math.max(1, servings - 1))}>−</button>
          <span className="num small"><b>{servings}</b> rac.</span>
          <button className="btn icon sm quiet" aria-label="Más raciones" onClick={() => setServings(r.id, servings + 1)}>+</button>
        </div>
        <button className="btn sm quiet" aria-pressed={voiceOn} onClick={toggleVoice} disabled={!voiceSupported} title={voiceSupported ? 'Controla con tu voz: «siguiente», «anterior», «repetir», «iniciar temporizador»' : 'Tu navegador no ofrece reconocimiento de voz'}><IconMic /> {voiceOn ? 'Escuchando' : 'Voz'}</button>
        <button className="btn sm quiet" onClick={() => setHelp((h) => !h)} aria-expanded={help}><IconSpark /> Asistente</button>
        <span className="kicker muted cook-wake" title="Mantiene la pantalla encendida mientras cocinas">{wake === 'on' ? 'Pantalla activa' : wake === 'na' ? 'Pantalla: no disponible' : ''}</span>
      </header>
      {voiceMsg && <p className="kicker muted cook-voice" role="status">{voiceMsg}</p>}

      {timers.length > 0 && (
        <ul className="cook-timers" aria-label="Temporizadores">
          {stepTimers.map((t) => {
            const left = remaining(t, now)
            return (
              <li key={t.id} className={`ct ${t.done ? 'done' : ''}`}>
                <span className="kicker">{t.label}</span>
                <span className="ct-t num">{t.done ? '¡Listo!' : fmtClock(left)}</span>
                <span className="ct-bar" style={{ transform: `scaleX(${t.done ? 1 : 1 - left / t.total})` }} />
                <span className="row" style={{ gap: 0 }}>
                  {t.done ? <button className="btn sm" onClick={() => timerApi.remove(t.id)}>Parar</button> : (
                    <>
                      <button className="btn sm quiet" onClick={() => (t.end ? timerApi.pause(t.id) : timerApi.start(t.id))}>{t.end ? 'Pausa' : 'Seguir'}</button>
                      <button className="btn sm quiet" aria-label="Añadir un minuto" onClick={() => timerApi.adjust(t.id, 60)}>+1</button>
                      <button className="btn icon sm quiet" aria-label="Quitar temporizador" onClick={() => timerApi.remove(t.id)}><IconClose /></button>
                    </>
                  )}
                </span>
              </li>
            )
          })}
        </ul>
      )}
      {ringing.length > 0 && <div className="cook-alarm" role="alert">Temporizador terminado</div>}

      <main className="cook-main">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={step} className="cook-step"
            initial={{ opacity: 0, x: dir * 36 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: dir * -36 }}
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}>
            <div className="cook-num cond num" aria-hidden="true">{String(step + 1).padStart(2, '0')}</div>
            <div className="cook-info">
              <p className="kicker accent">Paso {step + 1} de {total}</p>
              <h1 className="display cook-title">{cur?.title}</h1>
              <p className="cook-text">{cur?.text}</p>

              {(cur?.timer || cur?.temp) && (
                <div className="cook-tools">
                  {cur?.temp && <div className="cook-temp"><IconFlame /><span className="cond num">{cur.temp.c}</span><span className="kicker">°C</span></div>}
                  {cur?.timer && (
                    <button className="cook-timer-btn" onClick={startStepTimer} aria-label={myTimer ? (myTimer.end ? 'Pausar temporizador' : 'Reanudar temporizador') : `Iniciar temporizador de ${fmtClock(cur.timer)}`}>
                      <IconTimer />
                      <span className="cond num">{fmtClock(myTimer ? remaining(myTimer, now) : cur.timer)}</span>
                      <span className="kicker">{myTimer ? (myTimer.done ? 'Terminado' : myTimer.end ? 'Pausar' : 'Seguir') : 'Iniciar'}</span>
                    </button>
                  )}
                </div>
              )}

              {used.length > 0 && (
                <div className="cook-ings">
                  <h2 className="kicker muted">En este paso</h2>
                  <ul>
                    {used.map(({ i, ing }) => {
                      const s = scaleIngredient(ing, r.servings, servings); const q = formatQty(s.q, s.u)
                      return <li key={i}><span className="num cook-q">{q.qty}{pluralUnit(q.unit, q.qty) ? ` ${pluralUnit(q.unit, q.qty)}` : ''}</span><span>{ing.name}</span></li>
                    })}
                  </ul>
                </div>
              )}
            </div>
          </motion.div>
        </AnimatePresence>
      </main>

      <footer className="cook-foot">
        <ol className="cook-prog" aria-label="Progreso">
          {r.steps.map((_, i) => (<li key={i}><button aria-label={`Ir al paso ${i + 1}`} aria-current={i === step} data-done={i < step} onClick={() => { setDir(i > step ? 1 : -1); setStep(i) }} /></li>))}
        </ol>
        <div className="cook-nav">
          <button className="cook-btn" onClick={() => go(-1)} disabled={step === 0}><IconArrowLeft /> Anterior</button>
          {finished ? (
            <button className="cook-btn solid" onClick={() => { endSession(r.id); nav(`/app/receta/${r.id}`) }}>Terminar</button>
          ) : (
            <button className="cook-btn solid" onClick={() => go(1)}>Siguiente <IconArrow /></button>
          )}
        </div>
      </footer>

      {help && (
        <aside className="cook-help" aria-label="Asistente">
          <div className="spread"><span className="kicker accent">Asistente · paso {step + 1}</span><button className="btn icon sm quiet" aria-label="Cerrar asistente" onClick={() => setHelp(false)}><IconClose /></button></div>
          <Assistant embedded recipeId={r.id} step={step} />
        </aside>
      )}
    </div>
  )
}
