// Prueba del servidor del asistente contra un "proveedor" falso que solo existe durante este test
// (imita el formato de la API de Anthropic). En el producto no hay respuestas simuladas.
import http from 'node:http'
import { spawn } from 'node:child_process'
let pass = 0, fail = 0
const ok = (n, c, d = '') => { c ? pass++ : fail++; console.log(c ? '  ✔' : '  ✘', n, c ? '' : d) }

let lastBody
const mock = http.createServer((req, res) => {
  let d = ''; req.on('data', (c) => (d += c)); req.on('end', () => {
    lastBody = JSON.parse(d); ok.hdr = req.headers['x-api-key']
    if (lastBody.stream) {
      res.writeHead(200, { 'Content-Type': 'text/event-stream' })
      for (const t of ['Hola', ', ', 'cocinero']) res.write(`event: content_block_delta\ndata: ${JSON.stringify({ type: 'content_block_delta', delta: { type: 'text_delta', text: t } })}\n\n`)
      res.end()
    } else {
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ content: [{ type: 'tool_use', name: 'guardar_receta', input: { title: 'Prueba', description: 'd', category: 'Española', difficulty: 1, servings: 2, prepMin: 5, cookMin: 5, ingredients: [{ name: 'Huevo', u: 'ud', q: 2 }], steps: [{ title: 'Cocer', text: 'Cuece.' }] } }] }))
    }
  })
}).listen(9911)

const env = { ...process.env, ANTHROPIC_API_KEY: 'sk-test-not-real', ANTHROPIC_API_URL: 'http://127.0.0.1:9911/v1/messages', PORT: '8790' }
const srv = spawn('node', ['server/index.mjs'], { env, stdio: 'ignore' })
await new Promise((r) => setTimeout(r, 800))
const B = 'http://127.0.0.1:8790'
try {
  const st = await (await fetch(`${B}/api/status`)).json()
  ok('status: configurado cuando hay clave y no la expone', st.configured === true && !JSON.stringify(st).includes('sk-test'))
  const r = await fetch(`${B}/api/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: [{ role: 'user', content: '¿Cómo recupero una bechamel?' }], context: { recipe: { title: 'Bechamel', servings: 6, ingredients: [{ q: 50, u: 'g', name: 'Mantequilla' }], steps: [{ title: 'Roux', text: 'x' }] }, mine: [{ id: '1', title: 'Mi flan' }], step: 1 } }) })
  const txt = await r.text()
  const out = [...txt.matchAll(/data: (.*)\n/g)].map((m) => JSON.parse(m[1]).text).join('')
  ok('chat: transmite el texto en streaming', out === 'Hola, cocinero', out)
  ok('chat: la clave viaja solo servidor → proveedor', ok.hdr === 'sk-test-not-real')
  ok('chat: el contexto de receta, recetas propias y paso llega al modelo', lastBody.system.includes('RECETA ACTUAL: Bechamel') && lastBody.system.includes('Mi flan') && lastBody.system.includes('paso 2'))
  ok('chat: prompt de seguridad alimentaria y honestidad', /seguridad alimentaria/.test(lastBody.system) && /no inventes/i.test(lastBody.system))
  const im = await (await fetch(`${B}/api/import`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: 'Tortilla: 2 huevos…' }) })).json()
  ok('import: devuelve la receta estructurada', im.recipe?.title === 'Prueba' && im.recipe.ingredients[0].name === 'Huevo')
  const bad = await fetch(`${B}/api/import`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
  ok('import: rechaza peticiones vacías', bad.status === 400)
} finally { srv.kill(); mock.close() }
// sin clave
const srv2 = spawn('node', ['server/index.mjs'], { env: { ...process.env, ANTHROPIC_API_KEY: '', PORT: '8791' }, stdio: 'ignore' })
await new Promise((r) => setTimeout(r, 800))
const s2 = await (await fetch('http://127.0.0.1:8791/api/status')).json()
const c2 = await fetch('http://127.0.0.1:8791/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"messages":[]}' })
ok('sin clave: status indica qué falta y chat responde 503 con mensaje claro', s2.configured === false && s2.missing[0] === 'ANTHROPIC_API_KEY' && c2.status === 503 && /ANTHROPIC_API_KEY/.test((await c2.json()).error))
srv2.kill()
console.log(`\n${pass} correctas, ${fail} fallidas`); process.exit(fail ? 1 : 0)
