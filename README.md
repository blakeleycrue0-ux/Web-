# Plataforma gastronómica

Biblioteca de 100 recetas, recetario personal, modo cocina, herramientas culinarias, fichas técnicas y asistente de IA.
Interfaz editorial (cremas, serif de contraste, números enormes, líneas finas) pensada para ordenador, tablet y móvil.

> Marca pendiente: no hay nombre, logotipo ni eslogan. Para incorporarlos, edita **`src/brand.ts`** (y coloca el SVG en `public/`).

## Arrancar

```bash
npm install
npm run dev:all        # web en http://localhost:5173 + servidor del asistente en :8787
# o por separado: npm run dev  /  npm run server
npm test               # pruebas (escalado, conversiones, búsqueda, validez de la biblioteca)
npm run build          # tsc + vite build (PWA con service worker)
```

## Qué incluye

| Sección | Contenido |
|---|---|
| 01 Inicio | Portada editorial con la receta del día, continuar elaboración, guardadas, selección, categorías, acceso al asistente |
| 02 Explorar | Búsqueda sin acentos; filtros por categoría, ingredientes, dificultad, tiempo y técnicas; orden; favoritas; guardar en el recetario |
| 03 Mis recetas | Crear, editar, duplicar, eliminar; borradores con autoguardado; colecciones; fotos propias; historial; importar/exportar JSON |
| Receta | Foto grande + información; raciones con recálculo; ingredientes marcables; pasos; utensilios, técnicas, alérgenos, fuentes; imprimir, compartir, ficha técnica |
| Modo cocina | Número de paso gigante, temporizadores múltiples (siguen entre pasos), pantalla activa (Wake Lock), teclado, voz (Web Speech API), asistente con contexto del paso |
| 04 Asistente | Chat con streaming, contexto de receta y de tus recetas, foto adjunta, «convertir en receta» |
| 05 Herramientas | Conversor, raciones, temporizadores, costes, rendimientos, mermas, porcentajes de panadería |
| Ficha técnica | Escandallo con bruto/neto/merma/coste, coste por ración, procedimiento; imprimir/PDF y CSV |

## Asistente de IA

El navegador **nunca** ve la clave. `server/index.mjs` la lee de `ANTHROPIC_API_KEY`:

1. Copia `.env.example` a `.env` y escribe la clave.
2. `npm run server` (o `npm run dev:all`).

Sin clave, la interfaz lo indica con claridad («Qué falta para activarla») y **no hay respuestas simuladas**.
Para desplegarlo en producción, el mismo código se puede alojar como función serverless (`/api/status`, `/api/chat`, `/api/import`).

## Biblioteca de recetas

Fuente: `src/data/recipes/*.mjs` (formato compacto) → `npm run recipes:build` genera `src/data/library.json` y **valida**
(≥100 recetas, distribución por categoría, cantidades, unidades, pasos, fuentes, coherencia de tiempos).
`npm run recipes:validate` solo valida.

Cada receta lleva `sources` (solo URLs realmente consultadas) y `verified`/`verifyNote`:
`verified: true` = cantidades contrastadas con las fuentes citadas (la nota dice qué y qué difiere);
`verified: false` = formulación clásica sin contrastar (la nota lo explica, y la receta lo muestra).

### Fotografías

`npm run photos` descarga la imagen principal del artículo de Wikipedia de cada plato (`src/data/photo-sources.mjs`),
solo con licencia CC0 / dominio público / CC BY / CC BY-SA, y guarda autor, licencia y enlace en `src/data/photos.json`.
Si no hay imagen válida, la receta se muestra con una composición tipográfica; **nunca** se usa la foto de otro plato.

## Persistencia y cuentas

Ahora: IndexedDB (con copia en `localStorage`), en este dispositivo. Para varios dispositivos y usuarios,
`supabase/schema.sql` crea las tablas con Row Level Security (cada usuario solo ve lo suyo) y un bucket privado de fotos.
No se ha creado ningún proyecto ni se ha contratado ningún servicio.

## Estructura

```
src/brand.ts            identidad (vacía a propósito)
src/lib/                store, escalado, unidades, búsqueda, temporizadores, voz, cliente de IA
src/pages/              Inicio, Explorar, Receta, Mis recetas, Editor, Modo cocina, Asistente, Herramientas, Ficha
src/data/recipes/       100 recetas (fuente) · library.json (generado) · photos.json
server/index.mjs        proxy del asistente (clave solo en el servidor)
scripts/                build-library, fetch-photos, shots (capturas de revisión)
supabase/schema.sql     esquema + RLS
```
