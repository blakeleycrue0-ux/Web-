export type Difficulty = 1 | 2 | 3
export const DIFFICULTY_LABEL: Record<Difficulty, string> = { 1: 'Fácil', 2: 'Media', 3: 'Alta' }

export const CATEGORIES = [
  'Española', 'Mediterránea', 'Internacional', 'Carnes', 'Pescados y mariscos',
  'Arroces y pastas', 'Verduras, cremas y sopas', 'Pastelería', 'Básicos, salsas y fondos', 'Panadería',
] as const
export type Category = (typeof CATEGORIES)[number]

export interface Ingredient {
  /** cantidad numérica; null = "al gusto" / sin cantidad */
  q: number | null
  /** unidad: g, kg, ml, l, ud, cda, cdta, pizca, diente, hoja, rama... */
  u: string
  name: string
  note?: string
  group?: string
  /** % de merma de limpieza (peso bruto → neto), solo cuando es relevante */
  waste?: number
  /** el ingrediente no se escala linealmente (sal, levadura...) */
  fixed?: boolean
}

export interface Step {
  title: string
  text: string
  /** segundos */
  timer?: number
  temp?: { c: number; label?: string }
  /** índices en recipe.ingredients usados en este paso */
  uses?: number[]
  /** fotografía del propio paso (ruta bajo /photos); solo si corresponde a esa elaboración */
  photo?: string
}

export interface Photo {
  file: string
  credit: string
  license: string
  sourceUrl: string
  /** true = imagen generada con IA (no es una fotografía real) */
  generated?: boolean
}

export interface SourceRef {
  name: string
  url?: string
  note?: string
}

export interface Recipe {
  id: string
  title: string
  description: string
  category: Category | string
  region?: string
  difficulty: Difficulty
  servings: number
  prepMin: number
  cookMin: number
  restMin?: number
  ingredients: Ingredient[]
  steps: Step[]
  tools: string[]
  techniques: string[]
  allergens: string[]
  notes?: string
  storage?: string
  tags?: string[]
  sources: SourceRef[]
  /** false = alguna cifra no se ha podido contrastar con una fuente externa */
  verified: boolean
  verifyNote?: string
  photo?: Photo | null
  /** receta del usuario */
  mine?: boolean
  draft?: boolean
  updatedAt?: number
  history?: { at: number; title: string }[]
}

export const totalMin = (r: Pick<Recipe, 'prepMin' | 'cookMin' | 'restMin'>) =>
  r.prepMin + r.cookMin + (r.restMin ?? 0)
