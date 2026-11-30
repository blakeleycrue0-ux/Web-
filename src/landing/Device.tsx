import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'

interface DeviceMeta { src: string; w: number; h: number; screen: { x: number; y: number; w: number; h: number } }
const BASE = `${import.meta.env.BASE_URL}landing/devices`
let cache: Promise<DeviceMeta | null> | undefined
const load = () => (cache ??= fetch(`${BASE}/iphone.json`, { cache: 'no-cache' }).then((r) => (r.ok && (r.headers.get('content-type') ?? '').includes('json') ? r.json() : null)).catch(() => null))

export function useDevice() {
  const [m, setM] = useState<DeviceMeta | null | undefined>(undefined)
  useEffect(() => { let live = true; load().then((v) => live && setM(v)); return () => { live = false } }, [])
  return m
}

/**
 * Dispositivo: usa la fotografía/render real del iPhone suministrado (iphone.png + iphone.json, ver scripts/device-prep.mjs)
 * y coloca detrás, en el hueco de la pantalla, la captura real de la app.
 * Si ese recurso no existe, muestra la captura tal cual (sin marco inventado con CSS).
 */
export function Device({ children, style, className = '' }: { children: ReactNode; style?: CSSProperties; className?: string }) {
  const m = useDevice()
  if (!m) return <div className={`dev-flat ${className}`} style={style}>{children}</div>
  const s = m.screen
  return (
    <div className={`dev ${className}`} style={{ ...style, aspectRatio: `${m.w} / ${m.h}` }}>
      <div className="dev-screen" style={{ left: `${s.x}%`, top: `${s.y}%`, width: `${s.w}%`, height: `${s.h}%` }}>{children}</div>
      <img className="dev-frame" src={`${BASE}/${m.src}`} alt="" draggable={false} />
    </div>
  )
}
