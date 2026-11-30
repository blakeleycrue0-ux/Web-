import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useRecipe } from '../data'
import { useStore, setPrice } from '../lib/store'
import { brand } from '../brand'
import { totalMin } from '../types'
import { fmtDuration } from '../lib/scale'

const toG = (q: number | null, u: string) => (q == null ? null : u === 'g' ? q : u === 'kg' ? q * 1000 : u === 'ml' ? q : u === 'l' ? q * 1000 : u === 'cl' ? q * 10 : null)
const num = (s: string) => { const v = Number(s.replace(',', '.')); return Number.isFinite(v) ? v : 0 }
const fmt = (v: number, d = 2) => v.toLocaleString('es-ES', { maximumFractionDigits: d, minimumFractionDigits: d })

export function TechSheet() {
  const { id } = useParams()
  const r = useRecipe(id)
  const prices = useStore((s) => (id ? s.prices[id] : undefined)) ?? {}
  const [servings, setServ] = useState<number | null>(null)
  const [finalW, setFinalW] = useState('')
  const [wOverride, setW] = useState<Record<string, string>>({})
  const [wasteOverride, setWaste] = useState<Record<string, string>>({})

  const rows = useMemo(() => (r ? r.ingredients.map((i) => {
    const key = i.name
    const baseG = toG(i.q, i.u)
    const gross = wOverride[key] !== undefined ? num(wOverride[key]) : baseG
    const waste = wasteOverride[key] !== undefined ? num(wasteOverride[key]) : i.waste ?? 0
    const net = gross != null ? gross * (1 - waste / 100) : null
    const price = prices[key] ?? 0
    const cost = gross != null ? (gross / 1000) * price : null
    return { i, gross, waste, net, price, cost, needsWeight: baseG == null }
  }) : []), [r, wOverride, wasteOverride, prices])

  if (!r || !id) return <div className="empty"><p className="display" style={{ fontSize: 56 }}>Receta no encontrada</p><Link className="link" to="/app/explorar">Volver</Link></div>

  const sv = servings ?? r.servings
  const sumGross = rows.reduce((a, x) => a + (x.gross ?? 0), 0)
  const sumNet = rows.reduce((a, x) => a + (x.net ?? 0), 0)
  const cost = rows.reduce((a, x) => a + (x.cost ?? 0), 0)
  const fw = finalW !== '' ? num(finalW) : sumNet
  const yieldPct = sumGross > 0 ? (fw / sumGross) * 100 : 0

  const csv = () => {
    const lines = [['Ingrediente', 'Cantidad', 'Unidad', 'Bruto (g)', 'Merma (%)', 'Neto (g)', '€/kg', 'Coste (€)'],
      ...rows.map((x) => [x.i.name, x.i.q ?? '', x.i.u, x.gross ?? '', x.waste, x.net ?? '', x.price, x.cost?.toFixed(2) ?? ''])]
    const blob = new Blob(['﻿' + lines.map((l) => l.join(';')).join('\n')], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `ficha-${r.id}.csv`; a.click(); URL.revokeObjectURL(a.href)
  }

  return (
    <div className="sheet-wrap">
      <div className="sheet-bar noprint">
        <Link to={`/app/receta/${r.id}`} className="link">← Volver a la receta</Link>
        <span className="row wrap"><button className="btn" onClick={csv}>Exportar CSV</button><button className="btn solid" onClick={() => window.print()}>Imprimir / PDF</button></span>
      </div>
      <article className="sheet">
        <header className="sheet-head">
          <div className="spread"><span className="kicker accent">Ficha técnica</span><span className="kicker muted">{brand.name ?? ''}</span></div>
          <h1 className="display sheet-title">{r.title}</h1>
          <dl className="sheet-meta">
            <div><dt>Categoría</dt><dd>{r.category}</dd></div>
            <div><dt>Raciones</dt><dd className="num"><input className="inline num noprint" type="number" min={1} value={sv} onChange={(e) => setServ(Math.max(1, Number(e.target.value)))} aria-label="Raciones" /><span className="onlyprint">{sv}</span></dd></div>
            <div><dt>Tiempo total</dt><dd className="num">{fmtDuration(totalMin(r))}</dd></div>
            <div><dt>Fecha</dt><dd className="num">{new Date().toLocaleDateString('es-ES')}</dd></div>
          </dl>
        </header>

        <section>
          <h2 className="kicker sheet-h">Escandallo</h2>
          <div className="table-wrap">
            <table className="sheet-table">
              <thead><tr><th>Ingrediente</th><th>Cantidad</th><th>Bruto (g)</th><th>Merma %</th><th>Neto (g)</th><th>€/kg</th><th>Coste</th></tr></thead>
              <tbody>
                {rows.map((x, k) => (
                  <tr key={k}>
                    <td>{x.i.name}{x.i.note ? <em className="muted"> · {x.i.note}</em> : null}</td>
                    <td className="num">{x.i.q ?? '—'} {x.i.q != null ? x.i.u : ''}</td>
                    <td className="num"><input className="inline num" inputMode="decimal" aria-label={`Peso bruto de ${x.i.name}`} value={wOverride[x.i.name] ?? (x.gross != null ? String(Math.round(x.gross * 10) / 10) : '')} placeholder={x.needsWeight ? 'g' : ''} onChange={(e) => setW({ ...wOverride, [x.i.name]: e.target.value })} /></td>
                    <td className="num"><input className="inline num" inputMode="decimal" aria-label={`Merma de ${x.i.name}`} value={wasteOverride[x.i.name] ?? String(x.waste)} onChange={(e) => setWaste({ ...wasteOverride, [x.i.name]: e.target.value })} /></td>
                    <td className="num">{x.net != null ? fmt(x.net, 0) : '—'}</td>
                    <td className="num"><input className="inline num" inputMode="decimal" aria-label={`Precio por kilo de ${x.i.name}`} value={prices[x.i.name] ?? ''} placeholder="0,00" onChange={(e) => setPrice(r.id, x.i.name, num(e.target.value))} /></td>
                    <td className="num">{x.cost != null ? `${fmt(x.cost)} €` : '—'}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr><td>Total</td><td /><td className="num">{fmt(sumGross, 0)}</td><td className="num">{sumGross > 0 ? fmt((1 - sumNet / sumGross) * 100, 1) : '—'}</td><td className="num">{fmt(sumNet, 0)}</td><td /><td className="num">{fmt(cost)} €</td></tr>
              </tfoot>
            </table>
          </div>
          <p className="small muted noprint">Los precios por kilo son tuyos y se guardan en este dispositivo. Los ingredientes por unidad (huevos, dientes…) necesitan que indiques su peso en gramos.</p>
        </section>

        <section className="sheet-sum">
          <div><span className="kicker muted">Peso final</span><span className="cond big num"><input className="inline big num noprint" inputMode="decimal" value={finalW !== '' ? finalW : String(Math.round(sumNet))} onChange={(e) => setFinalW(e.target.value)} aria-label="Peso final en gramos" /><span className="onlyprint">{fmt(fw, 0)}</span></span><span className="kicker">g</span></div>
          <div><span className="kicker muted">Rendimiento</span><span className="cond big num">{fmt(yieldPct, 0)}</span><span className="kicker">%</span></div>
          <div><span className="kicker muted">Coste total</span><span className="cond big num">{fmt(cost)}</span><span className="kicker">€</span></div>
          <div><span className="kicker muted">Coste por ración</span><span className="cond big num">{fmt(sv > 0 ? cost / sv : 0)}</span><span className="kicker">€</span></div>
        </section>

        <section className="sheet-cols">
          <div>
            <h2 className="kicker sheet-h">Procedimiento</h2>
            <ol className="sheet-steps">{r.steps.map((s, i) => (<li key={i}><b>{i + 1}. {s.title}.</b> {s.text}{s.temp ? ` (${s.temp.c} °C)` : ''}</li>))}</ol>
          </div>
          <div>
            <h2 className="kicker sheet-h">Técnicas</h2><p>{r.techniques.join(' · ') || '—'}</p>
            <h2 className="kicker sheet-h">Utensilios</h2><p>{r.tools.join(' · ') || '—'}</p>
            <h2 className="kicker sheet-h">Alérgenos</h2><p>{r.allergens.join(' · ') || 'Ninguno de los 14 principales en la receta base'}</p>
            <h2 className="kicker sheet-h">Conservación</h2><p>{r.storage || '—'}</p>
            <h2 className="kicker sheet-h">Observaciones</h2><p>{r.notes || '—'}</p>
          </div>
        </section>
      </article>
    </div>
  )
}
