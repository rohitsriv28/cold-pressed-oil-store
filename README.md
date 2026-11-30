# Swarika — Cold-Pressed Oils E-commerce Platform

Monorepo for the Swarika storefront, admin panel and API. The shared package and the business features are added in later phases.

## Requirements

- Node.js 26 LTS (verified on v26.13.0)
- npm 11 (the workspace is migrated to Bun in a later step)

## Structure

| Path | Purpose |
|---|---|
| `apps/storefront` | Customer-facing React PWA (Vite + Tailwind CSS) |
| `apps/admin` | Owner/Administrator panel (Vite + Tailwind CSS) |
| `apps/api` | Express 5 API (`/api/v1`) |
| `docs/` | Local project documentation — intentionally untracked |

## Setup

```bash
npm install
```

## Development

```bash
npm run dev:storefront   # storefront dev server (http://localhost:5173)
npm run dev:admin        # admin dev server (http://localhost:5173)
npm run dev:api          # API dev server (http://127.0.0.1:4000)
```

What each app's dev server offers:

- **Storefront and admin** use Vite with React Fast Refresh.
- **API** runs `node --watch src/server.ts`. Node 26 strips TypeScript types natively, so no transpiler or `ts-node` is involved; source files must stay erasable (no enums, namespaces or parameter properties) and relative imports must include the `.ts` extension.

### API configuration

Copy `apps/api/.env.example` to `apps/api/.env` to override the defaults:

| Variable | Default | Purpose |
|---|---|---|
| `NODE_ENV` | `development` | `development`, `test` or `production` |
| `HOST` | `127.0.0.1` | Listener address |
| `PORT` | `4000` | Listener port |

The file is optional locally (`--env-file-if-exists`) and never committed.

### API endpoints

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/v1/health` | Liveness probe |

Every response carries an `x-request-id` header; errors use a consistent body:

```json
{ "error": { "code": "NOT_FOUND", "message": "...", "requestId": "..." } }
```

Logs are one JSON object per line on stdout/stderr (`api.started`, `request.completed`, `request.failed`).

## Build, type-check and lint

```bash
npm run build            # type-check and build every workspace
npm run typecheck        # type-check only
npm run lint             # lint every workspace
```

The API build emits JavaScript, source maps and rewritten `.js` import specifiers to `apps/api/dist`:

```bash
npm run build --workspace @swarika/api
npm run start --workspace @swarika/api
```

## Tooling

- TypeScript 7 with strict type checking in all three apps
- Vite 8, React 19, Tailwind CSS 4 (via `@tailwindcss/vite`)
- Express 5, `@types/express` 5, Node 26
- oxlint for linting
- Botanical Heritage design tokens are defined in each frontend app's `src/index.css`

Not yet in place: MongoDB, authentication, security middleware, tests and CI (Phases 1 and 2).
