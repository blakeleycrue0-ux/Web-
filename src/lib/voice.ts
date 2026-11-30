/**
 * Control por voz del modo cocina. Usa la Web Speech API del navegador (sin servidor ni claves).
 * Si el navegador no la ofrece, `voiceSupported` es false y la interfaz lo indica.
 * Para sustituirla por otro motor (p. ej. un servicio de reconocimiento propio),
 * basta con implementar la misma interfaz `VoiceEngine`.
 */
export type VoiceCommand = 'next' | 'prev' | 'repeat' | 'timer-start' | 'timer-stop'
export interface VoiceEngine { start(): void; stop(): void }

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const SR: any = typeof window !== 'undefined' ? (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition : undefined
export const voiceSupported = !!SR

const MAP: [RegExp, VoiceCommand][] = [
  [/\b(siguiente|adelante|avanza|continua|continúa)\b/, 'next'],
  [/\b(anterior|atras|atrás|vuelve|retrocede)\b/, 'prev'],
  [/\b(repite|repetir|otra vez)\b/, 'repeat'],
  [/\b(inicia|iniciar|empieza|empezar|arranca|pon).*(temporizador|tiempo|cuenta)\b/, 'timer-start'],
  [/\b(para|parar|pausa|pausar|detén|deten).*(temporizador|tiempo|cuenta)\b/, 'timer-stop'],
]
export const parseCommand = (t: string): VoiceCommand | null => {
  const s = t.toLowerCase()
  for (const [re, c] of MAP) if (re.test(s)) return c
  return null
}

export function createVoice(onCommand: (c: VoiceCommand, heard: string) => void, onState: (on: boolean, err?: string) => void): VoiceEngine | null {
  if (!SR) return null
  let rec: any = null // eslint-disable-line @typescript-eslint/no-explicit-any
  let want = false
  const make = () => {
    rec = new SR(); rec.lang = 'es-ES'; rec.continuous = true; rec.interimResults = false
    rec.onresult = (e: any) => { // eslint-disable-line @typescript-eslint/no-explicit-any
      const r = e.results[e.results.length - 1]; const heard = r[0].transcript as string
      const c = parseCommand(heard); if (c) onCommand(c, heard.trim())
    }
    rec.onerror = (e: any) => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { want = false; onState(false, 'Permiso de micrófono denegado') } } // eslint-disable-line @typescript-eslint/no-explicit-any
    rec.onend = () => { if (want) { try { rec.start() } catch { /* reinicio en curso */ } } else onState(false) }
  }
  return {
    start() { want = true; if (!rec) make(); try { rec.start(); onState(true) } catch { /* ya activo */ } },
    stop() { want = false; try { rec?.stop() } catch { /* ya parado */ } onState(false) },
  }
}
