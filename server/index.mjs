#!/usr/bin/env node
/**
 * Servidor del asistente culinario. La clave NUNCA llega al navegador:
 * se lee de ANTHROPIC_API_KEY (variable de entorno o archivo .env en la raíz).
 *   npm run server        -> http://127.0.0.1:8787  (Vite lo proxifica en /api)
 */
import http from 'node:http'
import { readFileSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const envFile = join(root, '.env')
if (existsSync(envFile)) {
  for (const l of readFileSync(envFile, 'utf8').split('\n')) {
    const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
  }
}
const KEY = process.env.ANTHROPIC_API_KEY
const MODEL = process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5'
const PORT = Number(process.env.PORT || 8787)
const API = process.env.ANTHROPIC_API_URL || 'https://api.anthropic.com/v1/messages'

const SYSTEM = `Eres un asistente especializado en cocina y gastronomía integrado en una aplicación de recetas. Respondes siempre en español, con claridad y concisión.

Criterios:
- Explicas técnicas, resuelves errores (emulsiones cortadas, grumos, texturas), propones sustituciones, adaptas cantidades y generas recetas completas cuando se te pide.
- Aplicas criterios de seguridad alimentaria: temperaturas internas seguras (aves 74 °C, carne picada 71 °C, cerdo 63 °C con reposo), cadena de frío, huevo crudo, alérgenos, conservación.
- Das cantidades concretas (g, ml, ud), tiempos y temperaturas. Si una cifra depende de variables (horno, tamaño), lo dices.
- Si no sabes algo o no puedes verificarlo, lo dices con claridad; no inventes datos, fuentes ni enlaces.
- Si recibes el contexto de una receta del usuario, trabaja con ella. Si recibes una fotografía, describe solo lo que realmente se aprecia y di qué no puedes determinar.
- Formato: texto limpio; listas cortas solo cuando ayuden; sin emojis.`

const RECIPE_TOOL = {
  name: 'guardar_receta',
  description: 'Devuelve la receta estructurada.',
  input_schema: {
    type: 'object',
    required: ['title', 'description', 'category', 'difficulty', 'servings', 'prepMin', 'cookMin', 'ingredients', 'steps'],
    properties: {
      title: { type: 'string' }, description: { type: 'string' },
      category: { type: 'string', enum: ['Española', 'Mediterránea', 'Internacional', 'Carnes', 'Pescados y mariscos', 'Arroces y pastas', 'Verduras, cremas y sopas', 'Pastelería', 'Básicos, salsas y fondos', 'Panadería'] },
      region: { type: 'string' }, difficulty: { type: 'integer', enum: [1, 2, 3] }, servings: { type: 'integer' },
      prepMin: { type: 'integer' }, cookMin: { type: 'integer' }, restMin: { type: 'integer' },
      ingredients: { type: 'array', items: { type: 'object', required: ['name', 'u'], properties: { q: { type: ['number', 'null'] }, u: { type: 'string', description: 'g, kg, ml, l, ud, cda, cdta, pizca, diente, hoja, rama…' }, name: { type: 'string' }, note: { type: 'string' }, group: { type: 'string' } } } },
      steps: { type: 'array', items: { type: 'object', required: ['title', 'text'], properties: { title: { type: 'string' }, text: { type: 'string' }, timer: { type: 'integer', description: 'segundos' }, temp: { type: 'object', properties: { c: { type: 'number' } } } } } },
      tools: { type: 'array', items: { type: 'string' } }, techniques: { type: 'array', items: { type: 'string' } },
      allergens: { type: 'array', items: { type: 'string' } }, notes: { type: 'string' }, storage: { type: 'string' },
    },
  },
}

const send = (res, code, body) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)) }
const readBody = (req) => new Promise((ok, ko) => {
  let d = ''; req.on('data', (c) => { d += c; if (d.length > 12e6) { ko(new Error('Petición demasiado grande')); req.destroy() } })
  req.on('end', () => { try { ok(JSON.parse(d || '{}')) } catch { ko(new Error('JSON no válido')) } })
})

function contextBlock(ctx = {}) {
  const out = []
  if (ctx.recipe) {
    const r = ctx.recipe
    out.push(`RECETA ACTUAL: ${r.title} (${r.servings} raciones)\nIngredientes:\n${(r.ingredients || []).map((i) => `- ${i.q ?? ''} ${i.u ?? ''} ${i.name}${i.note ? ` (${i.note})` : ''}`).join('\n')}\nPasos:\n${(r.steps || []).map((s, k) => `${k + 1}. ${s.title}: ${s.text}`).join('\n')}${r.allergens?.length ? `\nAlérgenos: ${r.allergens.join(', ')}` : ''}`)
    if (typeof ctx.step === 'number') out.push(`El usuario está cocinando y va por el paso ${ctx.step + 1}.`)
  }
  if (ctx.mine?.length) out.push(`RECETAS PERSONALES DEL USUARIO: ${ctx.mine.map((m) => m.title).join('; ')}`)
  return out.length ? `\n\n${out.join('\n\n')}` : ''
}

const imgBlock = (img) => (img ? [{ type: 'image', source: { type: 'base64', media_type: img.mediaType, data: img.data } }] : [])
const headers = () => ({ 'content-type': 'application/json', 'x-api-key': KEY, 'anthropic-version': '2023-06-01' })

async function chat(req, res) {
  if (!KEY) return send(res, 503, { error: 'El asistente no está activado: falta ANTHROPIC_API_KEY en el servidor.' })
  const { messages = [], context, image } = await readBody(req)
  const msgs = messages.slice(-24).map((m, i, a) => ({
    role: m.role,
    content: i === a.length - 1 && m.role === 'user' && image ? [...imgBlock(image), { type: 'text', text: m.content }] : m.content,
  }))
  const up = await fetch(API, { method: 'POST', headers: headers(), body: JSON.stringify({ model: MODEL, max_tokens: 2048, stream: true, system: SYSTEM + contextBlock(context), messages: msgs }) })
  if (!up.ok || !up.body) {
    const t = await up.text().catch(() => '')
    return send(res, 502, { error: `El proveedor de IA respondió ${up.status}. ${t.slice(0, 200)}` })
  }
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' })
  const dec = new TextDecoder(); let buf = ''
  try {
    for await (const chunk of up.body) {
      buf += dec.decode(chunk, { stream: true })
      const ev = buf.split('\n\n'); buf = ev.pop() ?? ''
      for (const e of ev) {
        const line = e.split('\n').find((l) => l.startsWith('data: ')); if (!line) continue
        try {
          const j = JSON.parse(line.slice(6))
          if (j.type === 'content_block_delta' && j.delta?.type === 'text_delta') res.write(`data: ${JSON.stringify({ text: j.delta.text })}\n\n`)
          if (j.type === 'error') res.write(`data: ${JSON.stringify({ error: j.error?.message || 'Error del proveedor' })}\n\n`)
        } catch { /* línea parcial */ }
      }
    }
  } catch (err) { res.write(`data: ${JSON.stringify({ error: String(err.message || err) })}\n\n`) }
  res.end()
}

async function importR(req, res) {
  if (!KEY) return send(res, 503, { error: 'La importación con IA no está activada: falta ANTHROPIC_API_KEY en el servidor.' })
  const { text, image } = await readBody(req)
  if (!text && !image) return send(res, 400, { error: 'Envía un texto o una fotografía' })
  const up = await fetch(API, {
    method: 'POST', headers: headers(),
    body: JSON.stringify({
      model: MODEL, max_tokens: 4096, system: 'Extraes recetas de texto o imágenes y las estructuras con la herramienta. Usa solo lo que aparezca en la fuente; si falta una cantidad pon q=null; si falta un tiempo estima prudentemente y no inventes datos de origen. Redacta los pasos con claridad, en español.',
      tools: [RECIPE_TOOL], tool_choice: { type: 'tool', name: 'guardar_receta' },
      messages: [{ role: 'user', content: [...imgBlock(image), { type: 'text', text: text || 'Extrae la receta de la imagen.' }] }],
    }),
  })
  const j = await up.json().catch(() => ({}))
  if (!up.ok) return send(res, 502, { error: `El proveedor de IA respondió ${up.status}` })
  const tu = (j.content || []).find((c) => c.type === 'tool_use')
  if (!tu) return send(res, 502, { error: 'No se pudo estructurar la receta' })
  send(res, 200, { recipe: tu.input })
}

http.createServer(async (req, res) => {
  try {
    const { pathname } = new URL(req.url, 'http://x')
    if (req.method === 'GET' && pathname === '/api/status') return send(res, 200, { configured: !!KEY, model: MODEL, missing: KEY ? [] : ['ANTHROPIC_API_KEY'] })
    if (req.method === 'POST' && pathname === '/api/chat') return await chat(req, res)
    if (req.method === 'POST' && pathname === '/api/import') return await importR(req, res)
    send(res, 404, { error: 'No encontrado' })
  } catch (e) { if (!res.headersSent) send(res, 500, { error: String(e.message || e) }); else res.end() }
}).listen(PORT, '127.0.0.1', () => console.log(`Asistente en http://127.0.0.1:${PORT} · IA ${KEY ? 'activada' : 'DESACTIVADA (falta ANTHROPIC_API_KEY)'}`))
