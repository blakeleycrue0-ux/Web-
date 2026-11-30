import type { Recipe } from '../types'
import { CATEGORIES } from '../types'

export function Photo({ recipe, ratio = '4 / 5', className = '', priority = false, sizes }: {
  recipe: Pick<Recipe, 'title' | 'photo' | 'category'>; ratio?: string; className?: string; priority?: boolean; sizes?: string
}) {
  const idx = Math.max(0, CATEGORIES.indexOf(recipe.category as (typeof CATEGORIES)[number])) + 1
  return (
    <div className={`photo ${recipe.photo ? '' : 'noimg'} ${className}`} style={{ aspectRatio: ratio }}>
      {recipe.photo ? (
        <img
          src={recipe.photo.file.startsWith('data:') ? recipe.photo.file : `${import.meta.env.BASE_URL}photos/${recipe.photo.file}`} alt={recipe.title}
          loading={priority ? 'eager' : 'lazy'} decoding="async" sizes={sizes}
        />
      ) : (
        <div className="plate" aria-label={recipe.title} role="img">
          <span className="kicker accent num">{String(idx).padStart(2, '0')}</span>
          <span className="t" aria-hidden="true">{recipe.title.trim().charAt(0).toUpperCase()}</span>
        </div>
      )}
    </div>
  )
}
