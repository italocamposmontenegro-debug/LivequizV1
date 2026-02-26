# LiveQuizV1 (MVP)

App web tipo Mentimeter para evaluaciones formativas en vivo:

- 100+ estudiantes simultáneos (según plan Cloudflare).
- Entrada ultra simple: link/QR -> nombre -> entrar.
- Vista Host: conectados, gráfico de respuestas agregadas, control de avance, temporizador.
- El docente pega el cuestionario una vez y el sistema lo segmenta en preguntas.
- No se requiere exportar datos: solo visualización en vivo.

## Arquitectura (obligatoria)

- **Frontend estático** (React + Vite + TypeScript) desplegado en **GitHub Pages**.
- **Backend realtime externo** con **Cloudflare Workers + Durable Objects** (WebSockets).

Estructura del repo:

```
/apps
  /web      # frontend (GitHub Pages)
  /server   # Cloudflare Worker + Durable Object
README.md
LICENSE
.gitignore
```

---

## 1) Ejecutar localmente (dev)

### Frontend

```bash
cd apps/web
npm i
npm run dev
```

Crea un `.env.local` si quieres apuntar a un backend:

```bash
VITE_API_BASE_URL=http://127.0.0.1:8787
```

> En dev, si no defines `VITE_API_BASE_URL`, la app intentará usar `window.location.origin`.

### Backend (Cloudflare Worker)

Requiere `wrangler`:

```bash
cd apps/server
npm i
npx wrangler dev
```

Por defecto escucha en `http://127.0.0.1:8787`.

---

## 2) Deploy Frontend en GitHub Pages

Este repo asume que tu repo se llama **LivequizV1** y tu GH Pages se sirve en:

`https://<usuario>.github.io/LivequizV1/`

En `apps/web/vite.config.ts` está definido:

- `base: "/LivequizV1/"`

Si tu repo tiene otro nombre, cambia ese `base`.

Workflow listo en `.github/workflows/pages.yml`.

> Routing: se usa **HashRouter** para evitar problemas de 404 en GitHub Pages.

---

## 3) Deploy Backend (Cloudflare Workers + Durable Objects)

### 3.1 Desplegar

```bash
cd apps/server
npx wrangler login
npx wrangler deploy
```

`wrangler.toml` incluye un Durable Object `ROOMS`.

### 3.2 Configurar URL en el frontend

Define:

- `VITE_API_BASE_URL=https://<tu-worker>.workers.dev`

---

## 4) Formatos de Quiz soportados

### 4.1 JSON canónico

Ver ejemplo en:

- `apps/web/public/examples/quiz_short.json`
- `apps/web/public/examples/quiz_medium.json`

### 4.2 Texto pegable (rápido)

Ejemplo (la app lo parsea a JSON canónico):

```
TÍTULO: Diagnóstico
DESCRIPCIÓN: Repaso rápido
TIEMPO_DEFECTO: 30

PREGUNTA 1
ENUNCIADO: ¿Cuál es la prioridad absoluta según Helsinki?
A) El progreso de la ciencia.
B) El bienestar, salud y dignidad del paciente.
C) Reducir costos.
D) Publicar rápido.
CORRECTA: B
EXPLICACIÓN: La prioridad son las personas.
TIEMPO: 25
```

Reglas:
- Si falta `TIEMPO`, se usa `TIEMPO_DEFECTO`.
- `EXPLICACIÓN` es opcional.
- Parser tolera espacios y saltos.

---

## 5) Endpoints del backend (MVP)

- `POST /api/rooms` -> `{ roomCode, hostToken }`
- `POST /api/rooms/:roomCode/quiz` (auth `hostToken`)
- `POST /api/rooms/:roomCode/start` (auth `hostToken`)
- `POST /api/rooms/:roomCode/next` (auth `hostToken`)
- `GET  /api/rooms/:roomCode/state` (debug)

WebSocket:

- `GET /ws?roomCode=XXXX&role=host|player&name=...&hostToken=...`

Eventos WS (JSON):
- `room_state`
- `player_joined`
- `question_changed`
- `answer_update`
- `timer_tick` (opcional)

