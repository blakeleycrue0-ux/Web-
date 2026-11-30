import lib from './library.json'
import type { Recipe } from '../types'
import { useStore } from '../lib/store'
import { useMemo } from 'react'

export const library = lib as unknown as Recipe[]
const byId = new Map(library.map((r) => [r.id, r]))

export function useRecipes(): Recipe[] {
  const mine = useStore((s) => s.mine)
  return useMemo(() => [...mine, ...library], [mine])
}
export function useRecipe(id: string | undefined): Recipe | undefined {
  const mine = useStore((s) => s.mine)
  return useMemo(() => (id ? mine.find((r) => r.id === id) ?? byId.get(id) : undefined), [id, mine])
}
export const getLibraryRecipe = (id: string) => byId.get(id)
