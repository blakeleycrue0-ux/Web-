export type Dim = 'mass' | 'volume' | 'temp'
export interface Unit { id: string; label: string; dim: Dim; f: number }

// factor a g / ml
export const UNITS: Unit[] = [
  { id: 'g', label: 'gramos', dim: 'mass', f: 1 },
  { id: 'kg', label: 'kilos', dim: 'mass', f: 1000 },
  { id: 'oz', label: 'onzas', dim: 'mass', f: 28.349523125 },
  { id: 'lb', label: 'libras', dim: 'mass', f: 453.59237 },
  { id: 'ml', label: 'mililitros', dim: 'volume', f: 1 },
  { id: 'l', label: 'litros', dim: 'volume', f: 1000 },
  { id: 'cdta', label: 'cucharadita (5 ml)', dim: 'volume', f: 5 },
  { id: 'cda', label: 'cucharada (15 ml)', dim: 'volume', f: 15 },
  { id: 'taza', label: 'taza (240 ml)', dim: 'volume', f: 240 },
  { id: 'floz', label: 'onza líquida', dim: 'volume', f: 29.5735295625 },
  { id: 'pt', label: 'pinta US', dim: 'volume', f: 473.176473 },
  { id: 'c', label: '°C', dim: 'temp', f: 1 },
  { id: 'f', label: '°F', dim: 'temp', f: 1 },
  { id: 'k', label: 'K', dim: 'temp', f: 1 },
]

export function convertTemp(v: number, from: string, to: string) {
  const c = from === 'f' ? ((v - 32) * 5) / 9 : from === 'k' ? v - 273.15 : v
  return to === 'f' ? (c * 9) / 5 + 32 : to === 'k' ? c + 273.15 : c
}

export function convert(v: number, from: Unit, to: Unit) {
  if (from.dim === 'temp') return convertTemp(v, from.id, to.id)
  return (v * from.f) / to.f
}

/** Densidades aproximadas g/ml para pasar de volumen a peso. */
export const DENSITIES: { name: string; d: number }[] = [
  { name: 'Agua / leche', d: 1.0 },
  { name: 'Aceite de oliva', d: 0.91 },
  { name: 'Harina de trigo', d: 0.53 },
  { name: 'Azúcar blanco', d: 0.85 },
  { name: 'Azúcar glas', d: 0.56 },
  { name: 'Mantequilla', d: 0.96 },
  { name: 'Miel', d: 1.42 },
  { name: 'Sal fina', d: 1.2 },
  { name: 'Arroz crudo', d: 0.85 },
  { name: 'Cacao en polvo', d: 0.45 },
]
