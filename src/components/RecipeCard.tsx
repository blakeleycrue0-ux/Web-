import { Link } from 'react-router-dom'
import type { Recipe } from '../types'
import { DIFFICULTY_LABEL, totalMin } from '../types'
import { fmtDuration } from '../lib/scale'
import { Photo } from './Photo'
import { IconHeart } from './Icons'
import { toggleFavorite, useStore } from '../lib/store'

export function RecipeCard({ r, ratio = '4 / 3', size = 'md', badge }: { r: Recipe; ratio?: string; size?: 'sm' | 'md' | 'lg'; badge?: string }) {
  const fav = useStore((s) => s.favorites.includes(r.id))
  return (
    <article className={`rcard ${size}`}>
      <Link to={`/app/receta/${r.id}`} className="rcard-link" aria-label={r.title}>
        <Photo recipe={r} ratio={ratio} sizes={size === 'lg' ? '50vw' : '25vw'} />
      </Link>
      <button className="rcard-fav" aria-pressed={fav} aria-label={fav ? 'Quitar de favoritos' : 'Añadir a favoritos'} onClick={() => toggleFavorite(r.id)}>
        <IconHeart on={fav} width={18} height={18} />
      </button>
      {badge && <span className="rcard-badge">{badge}</span>}
      <Link to={`/app/receta/${r.id}`} className="rcard-txt">
        <h3>{r.title}</h3>
        <p className="num">{fmtDuration(totalMin(r))} · {DIFFICULTY_LABEL[r.difficulty]}</p>
      </Link>
    </article>
  )
}
