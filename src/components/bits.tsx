import { Link } from 'react-router-dom'
import type { Recipe } from '../types'
import { DIFFICULTY_LABEL, totalMin } from '../types'
import { fmtDuration } from '../lib/scale'
import { Photo } from './Photo'

export const metaLine = (r: Recipe) =>
  `${fmtDuration(totalMin(r))} · ${DIFFICULTY_LABEL[r.difficulty]} · ${r.servings} rac.`

export function Tile({ r, i, ratio = '4 / 5', big = false }: { r: Recipe; i?: number; ratio?: string; big?: boolean }) {
  return (
    <Link to={`/app/receta/${r.id}`} className={`tile ${big ? 'big' : ''}`}>
      <Photo recipe={r} ratio={ratio} sizes={big ? '40vw' : '25vw'} />
      <div className="tile-txt">
        <div className="spread">
          <span className="kicker accent num">{i != null ? String(i + 1).padStart(2, '0') : r.category}</span>
          <span className="kicker muted">{r.category}</span>
        </div>
        <h3 className="tile-title">{r.title}</h3>
        <p className="small muted num">{metaLine(r)}</p>
      </div>
    </Link>
  )
}

export function SectionHead({ n, title, right }: { n: string; title: string; right?: React.ReactNode }) {
  return (
    <div className="sechead bt">
      <span className="kicker accent num">{n}</span>
      <h2 className="kicker">{title}</h2>
      <span className="grow" />
      {right}
    </div>
  )
}
