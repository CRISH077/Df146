# KISU Backend — Milestone 1

Fastify + TypeScript API powering the KISU AI agent platform: REST + SSE streaming
chat, JWT auth, rate limiting, a pluggable multi-provider AI abstraction, and a
modular tool/plugin registry.

## What's included in this milestone

- **Server skeleton** — Fastify app factory, structured logging (pino), env validation (zod)
- **Auth** — register/login/me via JWT (`@fastify/jwt`), bcrypt password hashing
- **Rate limiting** — global, configurable via env
- **AI provider abstraction** — one interface, currently two active adapters: OpenAI (paid, tested against the real API shape) and OpenRouter (locked to a curated free-model allow-list, see below). Anthropic and Gemini adapters were built and are parked for now — easy to re-add later without touching the rest of the app.
- **Free-only OpenRouter policy** — the OpenRouter adapter is locked to a curated allow-list of six $0-priced models (Owl Alpha, NVIDIA Nemotron 3 Ultra/Super, Nex-N2-Pro, Poolside Laguna M.1, gpt-oss-120b). Any other model ID is rejected server-side, and `GET /api/v1/chat/models` exposes the list to the frontend for a model picker. **KISU now defaults to OpenRouter** so a single free API key is enough to try the whole system — see "Getting started".
- **Chat endpoint** — SSE streaming completions through any configured provider
- **Plugin system** — registry + one working example (`calculator`), with the permission-approval flag already wired into the route
- **WebSocket endpoint** — `/ws`, scaffolded for pushing agent status events (Planning/Searching/etc.) in a later milestone
- **API versioning** — everything under `/api/v1`

## Not yet built (future milestones)

- Persistent database (auth currently uses an in-memory user store — intentional, since the spec keeps user data client-side and no DB was chosen yet)
- Agent orchestration loop (plan → tool select → execute → review)
- Additional built-in plugins (web search, PDF reader, file analyzer, etc.)
- Refresh tokens / logout / token revocation

## Getting started

```bash
cd kisu-backend
npm install
cp .env.example .env
# edit .env and set JWT_SECRET + OPENROUTER_API_KEY (free key: https://openrouter.ai/keys)
npm run dev
```

Server starts on `http://localhost:4000`.

## API reference

| Method | Route                          | Auth | Description                          |
|--------|---------------------------------|------|---------------------------------------|
| GET    | `/health`                       | No   | Health check                          |
| POST   | `/api/v1/auth/register`         | No   | Create account, returns JWT           |
| POST   | `/api/v1/auth/login`            | No   | Login, returns JWT                    |
| GET    | `/api/v1/auth/me`               | Yes  | Current user info                     |
| GET    | `/api/v1/chat/providers`        | Yes  | List providers + configured status    |
| GET    | `/api/v1/chat/models`           | Yes  | List the 6 allowed free OpenRouter models |
| POST   | `/api/v1/chat/completions`      | Yes  | SSE streaming chat completion         |
| GET    | `/api/v1/plugins`               | Yes  | List registered plugins               |
| POST   | `/api/v1/plugins/:id/execute`   | Yes  | Run a plugin (permission header if required) |
| WS     | `/ws`                            | No*  | Real-time status channel (auth to be added) |

Auth: send `Authorization: Bearer <token>`.

### Example: streaming chat

```bash
curl -N -X POST http://localhost:4000/api/v1/chat/completions \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"provider":"openrouter","model":"nvidia/nemotron-3-ultra-550b-a55b:free","messages":[{"role":"user","content":"Hello"}]}'
```

Omit `model` to use the default (`nvidia/nemotron-3-ultra-550b-a55b:free`), or call `GET /api/v1/chat/models` first to list all six allowed free models. Sending any other model ID to the `openrouter` provider returns an error — this is enforced server-side, not just in the UI.

## Folder structure

```
src/
  config/     env validation
  plugins/    Fastify plugins (auth, rate limit, error handler, websocket)
  routes/v1/  versioned REST routes
  services/
    ai/       provider interface + adapters + factory
    auth/     jwt + user auth logic
    plugin/   tool/plugin registry
  types/      shared TypeScript types
  utils/      logger
  app.ts      Fastify app factory
  server.ts   entry point
```

## Design notes / trade-offs

- **In-memory auth store**: fastest way to get a working, testable auth flow this milestone. Swapping in a real DB later only touches `auth.service.ts` — routes and JWT logic are unaffected.
- **SSE over WebSocket for chat**: SSE is simpler and sufficient for one-directional token streaming; WebSocket is reserved for bidirectional agent status/events, matching the spec's split between "AI streaming (SSE)" and general WebSocket use.
- **Provider adapters use raw `fetch`** instead of each vendor's SDK, to keep the abstraction layer thin and avoid four different SDK conventions leaking into the interface. Trade-off: we maintain our own SSE parsing per provider, but gain full control over the normalized `StreamChunk` shape.

## Next milestone (needs your approval to proceed)

Suggest: **Agent orchestration loop** (understand → plan → select tools → execute → review) wired to the plugin registry and provider abstraction, with WebSocket status events. Let me know if you'd rather do the database layer first.
