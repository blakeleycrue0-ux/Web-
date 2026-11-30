import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { UNITS, convert, DENSITIES } from '../lib/units'
import { formatQty, fmtClock } from '../lib/scale'
import { timerApi, useTimers, remaining, unlockAudio } from '../lib/timers'
import { IconPlus, IconClose } from '../components/Icons'

const TOOLS = [
  { id: 'conversor', label: 'Conversor de unidades' },
  { id: 'raciones', label: 'Calculadora de raciones' },
  { id: 'temporizadores', label: 'Temporizadores' },
  { id: 'costes', label: 'Calculadora de costes' },
  { id: 'rendimientos', label: 'Rendimientos' },
  { id: 'mermas', label: 'Mermas' },
  { id: 'panaderia', label: 'Porcentajes de panadería' },
] as const

const n = (s: string) => { const v = Number(s.replace(',', '.')); return Number.isFinite(v) ? v : 0 }
const f = (v: number, d = 2) => (Number.isFinite(v) ? v.toLocaleString('es-ES', { maximumFractionDigits: d }) : '—')

function Big({ label, value, unit, onChange, step }: { label: string; value: string; unit?: string; onChange: (v: string) => void; step?: number }) {
  return (
    <label className="big-field">
      <span className="kicker muted">{label}</span>
      <span className="big-in"><input className="big-input cond num" inputMode="decimal" value={value} step={step} onChange={(e) => onChange(e.target.value)} aria-label={label} />{unit && <span className="kicker">{unit}</span>}</span>
    </label>
  )
}
function Out({ label, value, unit, sub }: { label: string; value: string; unit?: string; sub?: string }) {
  return (
    <div className="big-out" role="status">
      <span className="kicker muted">{label}</span>
      <span className="big-val cond num">{value}</span>{unit && <span className="kicker">{unit}</span>}
      {sub && <span className="small muted">{sub}</span>}
    </div>
  )
}

function Conversor() {
  const [dim, setDim] = useState<'mass' | 'volume' | 'temp'>('mass')
  const list = UNITS.filter((u) => u.dim === dim)
  const [v, setV] = useState('250')
  const [from, setFrom] = useState('g'); const [to, setTo] = useState('oz')
  const [dens, setDens] = useState(DENSITIES[0].d)
  const [mode, setMode] = useState<'same' | 'vol-mass'>('same')
  const fu = UNITS.find((u) => u.id === from)!; const tu = UNITS.find((u) => u.id === to)!
  const out = mode === 'same' || dim === 'temp' ? convert(n(v), fu, tu) : null
  const grams = (UNITS.find((u) => u.id === (from))!.dim === 'volume') ? n(v) * fu.f * dens : null
  const switchDim = (d: typeof dim) => { setDim(d); const l = UNITS.filter((u) => u.dim === d); setFrom(l[0].id); setTo(l[1].id); setMode('same') }
  return (
    <div className="tool-body">
      <div className="chips" role="tablist">{(['mass', 'volume', 'temp'] as const).map((d) => <button key={d} className="chip" role="tab" aria-pressed={dim === d} onClick={() => switchDim(d)}>{{ mass: 'Peso', volume: 'Volumen', temp: 'Temperatura' }[d]}</button>)}</div>
      <div className="tool-row">
        <Big label="Cantidad" value={v} onChange={setV} />
        <label className="field"><span>De</span><select className="select" value={from} onChange={(e) => setFrom(e.target.value)}>{list.map((u) => <option key={u.id} value={u.id}>{u.label}</option>)}</select></label>
        <label className="field"><span>A</span><select className="select" value={to} onChange={(e) => setTo(e.target.value)}>{list.map((u) => <option key={u.id} value={u.id}>{u.label}</option>)}</select></label>
      </div>
      {out != null && <Out label="Resultado" value={f(out, dim === 'temp' ? 1 : 2)} unit={tu.id === 'c' ? '°C' : tu.id === 'f' ? '°F' : tu.id === 'k' ? 'K' : tu.id} />}
      {dim === 'volume' && (
        <div className="tool-sub bt">
          <h3 className="kicker muted">De volumen a peso</h3>
          <label className="field"><span>Ingrediente</span><select className="select" value={dens} onChange={(e) => { setDens(Number(e.target.value)); setMode('vol-mass') }}>{DENSITIES.map((d) => <option key={d.name} value={d.d}>{d.name} · {d.d} g/ml</option>)}</select></label>
          {grams != null && <Out label={`${f(n(v))} ${fu.id} pesan aproximadamente`} value={f(grams, 0)} unit="g" sub="Densidad orientativa: varía con la compactación y la marca." />}
        </div>
      )}
    </div>
  )
}

function Raciones() {
  const [from, setFrom] = useState('4'); const [to, setTo] = useState('12')
  const [rows, setRows] = useState([{ q: '250', u: 'g', name: 'Harina' }, { q: '3', u: 'ud', name: 'Huevos' }, { q: '500', u: 'ml', name: 'Leche' }])
  const k = n(from) > 0 ? n(to) / n(from) : 0
  return (
    <div className="tool-body">
      <div className="tool-row">
        <Big label="Raciones de la receta" value={from} onChange={setFrom} />
        <Big label="Raciones que quieres" value={to} onChange={setTo} />
        <Out label="Factor" value={`×${f(k, 3)}`} />
      </div>
      <ul className="trows">
        {rows.map((r, i) => {
          const q = formatQty(n(r.q) * k, r.u)
          return (
            <li key={i} className="trow">
              <input className="input num" inputMode="decimal" aria-label="Cantidad" value={r.q} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, q: e.target.value } : x)))} />
              <input className="input" aria-label="Unidad" value={r.u} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, u: e.target.value } : x)))} />
              <input className="input" aria-label="Ingrediente" value={r.name} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
              <span className="trow-out num">{q.qty} {q.unit}</span>
              <button className="btn icon sm quiet" style={{ border: 0 }} aria-label="Quitar" onClick={() => setRows(rows.filter((_, j) => j !== i))}><IconClose /></button>
            </li>
          )
        })}
      </ul>
      <button className="btn" onClick={() => setRows([...rows, { q: '', u: 'g', name: '' }])}><IconPlus /> Añadir línea</button>
    </div>
  )
}

function Temporizadores() {
  const { timers, now } = useTimers()
  const [m, setM] = useState('10'); const [s, setS] = useState('0'); const [label, setLabel] = useState('')
  const presets = [['Huevo duro', 600], ['Pasta', 540], ['Arroz', 1080], ['Reposo carne', 300], ['Infusión', 180]] as const
  return (
    <div className="tool-body">
      <div className="tool-row">
        <Big label="Minutos" value={m} onChange={setM} />
        <Big label="Segundos" value={s} onChange={setS} />
        <label className="field"><span>Nombre</span><input className="input" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Opcional" /></label>
        <button className="btn solid" onClick={() => { const t = Math.round(n(m) * 60 + n(s)); if (t > 0) { unlockAudio(); timerApi.add(label.trim() || `Temporizador ${timers.length + 1}`, t) } }}>Iniciar</button>
      </div>
      <div className="chips">{presets.map(([l, t]) => <button key={l} className="chip" onClick={() => { unlockAudio(); timerApi.add(l, t) }}>{l} · {Math.round(t / 60)} min</button>)}</div>
      <ul className="tbig">
        {timers.map((t) => { const left = remaining(t, now); return (
          <li key={t.id} className={`tb ${t.done ? 'done' : ''}`}>
            <span className="kicker muted">{t.label}</span>
            <span className="tb-n cond num">{t.done ? '00:00' : fmtClock(left)}</span>
            <span className="ct-bar" style={{ transform: `scaleX(${t.done ? 1 : 1 - left / t.total})` }} />
            <span className="row wrap">
              {!t.done && <button className="btn sm" onClick={() => (t.end ? timerApi.pause(t.id) : timerApi.start(t.id))}>{t.end ? 'Pausa' : 'Seguir'}</button>}
              {!t.done && <button className="btn sm quiet" onClick={() => timerApi.adjust(t.id, 60)}>+1 min</button>}
              <button className="btn sm quiet" onClick={() => timerApi.reset(t.id)}>Reiniciar</button>
              <button className="btn sm quiet" onClick={() => timerApi.remove(t.id)}>{t.done ? 'Parar' : 'Quitar'}</button>
            </span>
          </li>
        ) })}
      </ul>
      {timers.length === 0 && <p className="muted">Sin temporizadores. Puedes lanzar varios a la vez; siguen en marcha aunque cambies de sección.</p>}
    </div>
  )
}

function Costes() {
  const [serv, setServ] = useState('4')
  const [rows, setRows] = useState([{ name: 'Patatas', g: '800', p: '1.4' }, { name: 'Huevos (ud ≈ 60 g)', g: '300', p: '3.2' }, { name: 'Aceite de oliva', g: '250', p: '7.5' }])
  const total = rows.reduce((a, r) => a + (n(r.g) / 1000) * n(r.p), 0)
  return (
    <div className="tool-body">
      <div className="tool-row"><Big label="Raciones" value={serv} onChange={setServ} /><Out label="Coste total" value={f(total)} unit="€" /><Out label="Coste por ración" value={f(n(serv) > 0 ? total / n(serv) : 0)} unit="€" /></div>
      <ul className="trows">
        <li className="trow head kicker muted"><span>Peso (g)</span><span>€ / kg</span><span>Ingrediente</span><span>Coste</span><span /></li>
        {rows.map((r, i) => (
          <li key={i} className="trow">
            <input className="input num" inputMode="decimal" aria-label="Peso en gramos" value={r.g} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, g: e.target.value } : x)))} />
            <input className="input num" inputMode="decimal" aria-label="Precio por kilo" value={r.p} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, p: e.target.value } : x)))} />
            <input className="input" aria-label="Ingrediente" value={r.name} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
            <span className="trow-out num">{f((n(r.g) / 1000) * n(r.p))} €</span>
            <button className="btn icon sm quiet" style={{ border: 0 }} aria-label="Quitar" onClick={() => setRows(rows.filter((_, j) => j !== i))}><IconClose /></button>
          </li>
        ))}
      </ul>
      <button className="btn" onClick={() => setRows([...rows, { name: '', g: '', p: '' }])}><IconPlus /> Añadir ingrediente</button>
      <p className="small muted">Para costes con merma de limpieza, usa la ficha técnica de una receta.</p>
    </div>
  )
}

function Rendimientos() {
  const [gross, setGross] = useState('1500'); const [net, setNet] = useState('1050'); const [portion, setPortion] = useState('180')
  const y = n(gross) > 0 ? (n(net) / n(gross)) * 100 : 0
  return (
    <div className="tool-body">
      <div className="tool-row"><Big label="Peso inicial" value={gross} unit="g" onChange={setGross} /><Big label="Peso final cocinado" value={net} unit="g" onChange={setNet} /><Big label="Porción" value={portion} unit="g" onChange={setPortion} /></div>
      <div className="tool-row"><Out label="Rendimiento" value={f(y, 1)} unit="%" /><Out label="Pérdida en cocción" value={f(100 - y, 1)} unit="%" /><Out label="Porciones obtenidas" value={f(n(portion) > 0 ? Math.floor(n(net) / n(portion)) : 0, 0)} sub={n(portion) > 0 ? `Sobran ${f(n(net) % n(portion), 0)} g` : undefined} /></div>
      <p className="small muted">Para saber cuánto comprar: peso necesario = porciones × porción ÷ rendimiento.</p>
      <Out label="Peso a comprar para 10 porciones" value={f(y > 0 ? (10 * n(portion)) / (y / 100) : 0, 0)} unit="g" />
    </div>
  )
}

function Mermas() {
  const [rows, setRows] = useState([{ name: 'Cebolla', g: '1000', nt: '900', p: '1.2' }, { name: 'Puerro', g: '1000', nt: '550', p: '2.4' }, { name: 'Gambas', g: '1000', nt: '450', p: '18' }])
  return (
    <div className="tool-body">
      <ul className="trows">
        <li className="trow head kicker muted five"><span>Bruto (g)</span><span>Neto (g)</span><span>€/kg bruto</span><span>Merma</span><span>€/kg neto</span><span /></li>
        {rows.map((r, i) => { const w = n(r.g) > 0 ? (1 - n(r.nt) / n(r.g)) * 100 : 0; const real = n(r.nt) > 0 ? (n(r.p) * n(r.g)) / n(r.nt) : 0; return (
          <li key={i} className="trow five">
            <input className="input num" inputMode="decimal" aria-label="Peso bruto" value={r.g} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, g: e.target.value } : x)))} />
            <input className="input num" inputMode="decimal" aria-label="Peso neto" value={r.nt} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, nt: e.target.value } : x)))} />
            <input className="input num" inputMode="decimal" aria-label="Precio por kilo bruto" value={r.p} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, p: e.target.value } : x)))} />
            <span className="trow-out num">{f(w, 1)} %</span>
            <span className="trow-out num">{f(real)} €</span>
            <button className="btn icon sm quiet" style={{ border: 0 }} aria-label="Quitar" onClick={() => setRows(rows.filter((_, j) => j !== i))}><IconClose /></button>
            <input className="input name" aria-label="Producto" value={r.name} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
          </li>
        ) })}
      </ul>
      <button className="btn" onClick={() => setRows([...rows, { name: '', g: '', nt: '', p: '' }])}><IconPlus /> Añadir producto</button>
      <p className="small muted">Merma = (bruto − neto) ÷ bruto. El coste real por kilo neto es el precio de compra dividido por el rendimiento de limpieza.</p>
    </div>
  )
}

function Panaderia() {
  const [flour, setFlour] = useState('1000')
  const [rows, setRows] = useState([{ name: 'Agua', pct: '70' }, { name: 'Sal', pct: '2' }, { name: 'Levadura fresca', pct: '1' }, { name: 'Masa madre', pct: '20' }])
  const total = n(flour) * (1 + rows.reduce((a, r) => a + n(r.pct), 0) / 100)
  const hyd = n(rows.find((r) => /agua/i.test(r.name))?.pct ?? '0')
  return (
    <div className="tool-body">
      <div className="tool-row"><Big label="Harina total (100 %)" value={flour} unit="g" onChange={setFlour} /><Out label="Peso total de masa" value={f(total, 0)} unit="g" /><Out label="Hidratación" value={f(hyd, 0)} unit="%" /></div>
      <ul className="trows">
        <li className="trow head kicker muted"><span>%</span><span>Ingrediente</span><span /><span>Gramos</span><span /></li>
        {rows.map((r, i) => (
          <li key={i} className="trow">
            <input className="input num" inputMode="decimal" aria-label="Porcentaje" value={r.pct} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, pct: e.target.value } : x)))} />
            <input className="input" aria-label="Ingrediente" value={r.name} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
            <span />
            <span className="trow-out num">{f((n(flour) * n(r.pct)) / 100, 1)} g</span>
            <button className="btn icon sm quiet" style={{ border: 0 }} aria-label="Quitar" onClick={() => setRows(rows.filter((_, j) => j !== i))}><IconClose /></button>
          </li>
        ))}
      </ul>
      <button className="btn" onClick={() => setRows([...rows, { name: '', pct: '' }])}><IconPlus /> Añadir ingrediente</button>
      <p className="small muted">Los porcentajes se expresan sobre el peso total de harina. Si usas masa madre, recuerda que aporta harina y agua propias.</p>
    </div>
  )
}

export function Tools() {
  const { tool = 'conversor' } = useParams()
  const nav = useNavigate()
  const cur = useMemo(() => TOOLS.find((t) => t.id === tool) ?? TOOLS[0], [tool])
  const body = { conversor: <Conversor />, raciones: <Raciones />, temporizadores: <Temporizadores />, costes: <Costes />, rendimientos: <Rendimientos />, mermas: <Mermas />, panaderia: <Panaderia /> }[cur.id]
  return (
    <div className="tools">
      <header className="ex-head">
        <div className="spread"><span className="kicker accent num">05</span><span className="kicker muted num">{TOOLS.findIndex((t) => t.id === cur.id) + 1} / {TOOLS.length}</span></div>
        <h1 className="display ex-title">Herramientas</h1>
      </header>
      <div className="tools-grid">
        <nav className="tools-index" aria-label="Herramientas">
          <ol>{TOOLS.map((t, i) => (<li key={t.id}><Link to={`/app/herramientas/${t.id}`} aria-current={t.id === cur.id ? 'page' : undefined} className="ti"><span className="accent num kicker">{String(i + 1).padStart(2, '0')}</span><span>{t.label}</span></Link></li>))}</ol>
          <label className="field tools-select"><span>Herramienta</span><select className="select" value={cur.id} onChange={(e) => nav(`/app/herramientas/${e.target.value}`)}>{TOOLS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select></label>
        </nav>
        <section className="tool" aria-labelledby="tool-h">
          <h2 id="tool-h" className="display tool-title">{cur.label}</h2>
          {body}
        </section>
      </div>
    </div>
  )
}
