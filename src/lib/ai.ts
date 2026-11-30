import type { Recipe } from '../types'

export interface AiStatus { configured: boolean; model?: string; missing?: string[] }

export async function aiStatus(): Promise<AiStatus> {
  const r = await fetch('/api/status')
  if (!r.ok) throw new Error('El servidor del asistente no responde')
  return r.json()
}

export interface ChatContext { recipe?: Pick<Recipe, 'title' | 'servings' | 'ingredients' | 'steps' | 'allergens' | 'notes'>; mine?: { id: string; title: string }[]; step?: number }

export async function* streamChat(
  messages: { role: 'user' | 'assistant'; content: string }[],
  context: ChatContext, image?: { mediaType: string; data: string }, signal?: AbortSignal,
): AsyncGenerator<string> {
  const res = await fetch('/api/chat', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, signal,
    body: JSON.stringify({ messages, context, image }),
  })
  if (!res.ok || !res.body) {
    let m = 'No se pudo contactar con el asistente'
    try { m = (await res.json()).error ?? m } catch { /* sin cuerpo */ }
    throw new Error(m)
  }
  const reader = res.body.getReader(); const dec = new TextDecoder(); let buf = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    buf += dec.decode(value, { stream: true })
    const parts = buf.split('\n\n'); buf = parts.pop() ?? ''
    for (const p of parts) {
      const line = p.split('\n').find((l) => l.startsWith('data: '))
      if (!line) continue
      const j = JSON.parse(line.slice(6))
      if (j.error) throw new Error(j.error)
      if (j.text) yield j.text as string
    }
  }
}

export async function importRecipe(input: { text?: string; image?: { mediaType: string; data: string } }): Promise<Partial<Recipe>> {
  const res = await fetch('/api/import', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) })
  const j = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(j.error ?? 'No se pudo importar la receta')
  return j.recipe
}
