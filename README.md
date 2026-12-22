# Swarika — Cold-Pressed Oils E-commerce Platform

Monorepo for the Swarika storefront, admin panel and API. Customers browse cold-pressed oils, build a cart, place Cash-on-Delivery orders and track them with an order number and phone. The single Owner manages catalogue, inventory, orders, customers, reviews, promotions, content, delivery zones, enquiries, settings and analytics from the admin panel.

The platform covers Nepal only, prices in NPR (integer paisa), uses the `Asia/Kathmandu` time zone and `+977` phone numbers. Customer accounts are phone + password; there is no OTP, email or SMS integration, and COD is the only payment method.

## Requirements

- **Node.js 26 LTS** — API runtime. The API executes TypeScript source directly with Node's native type stripping, so source files must stay erasable (no `enum`, `namespace`, parameter properties or decorators) and relative imports include the `.ts` extension.
- **Bun 1.3.x** — package manager and script runner. `bun.lock` is the only lockfile.
- **MongoDB replica set** — order creation and stock reservation use transactions. MongoDB Atlas works; local development needs a replica set (`rs.initiate()`).
- **Google Chrome** — local Playwright runs use the installed stable channel because bundled Chromium can be blocked on Windows. CI uses bundled Chromium on Linux.

## Structure

| Path | Purpose |
|---|---|
| `apps/storefront` | Customer storefront (React 19, Vite 8, Tailwind CSS 4, React Router 8; port 5173) |
| `apps/admin` | Owner admin panel (React 19, Vite 8, Tailwind CSS 4; port 5174) |
| `apps/api` | Express 5 API under `/api/v1` (Node 26, Mongoose 9, Zod, pdf-lib; port 4000) |
| `apps/api/media` | Curated product photography served at `/media`; credits in `IMAGE_CREDITS.md` |
| `packages/shared` | Shared constants, statuses, money/date/phone helpers, pagination and schemas |
| `e2e` | Playwright specs for the storefront, admin and cross-app flows |
| `docs/` | Local project documents — intentionally untracked |

## Setup

```bash
bun install
cp apps/api/.env.example apps/api/.env
```

Edit `apps/api/.env` with a MongoDB replica-set URI (database name `swarika` recommended), a random `JWT_SECRET` of at least 32 characters, and `OWNER_PHONE` / `OWNER_PASSWORD` for the Owner account. Then seed the baseline data:

```bash
bun run seed
```

The seed creates or updates the Owner account, categories, products with variants and stock, delivery zones, settings and content. It is safe to re-run. Use `bun run check:placeholders` to see which values are still placeholder content before a real launch.

### Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `NODE_ENV` | `development` | `development`, `test` or `production` (production sets `Secure` cookies) |
| `HOST` | `127.0.0.1` | API listener address |
| `PORT` | `4000` | API listener port |
| `LOG_LEVEL` | `info` | `debug`, `info`, `warn` or `error` |
| `MONGODB_URI` | required | Replica-set connection string |
| `MONGODB_URI_TEST` | — | Optional database used by integration tests (falls back to a `_test` database) |
| `STOREFRONT_ORIGIN` | `http://localhost:5173` | Allowed CORS origin for the storefront |
| `ADMIN_ORIGIN` | `http://localhost:5174` | Allowed CORS origin for the admin panel |
| `API_BASE_URL` | `http://127.0.0.1:4000/api/v1` | Public API base path |
| `PUBLIC_API_URL` | `http://<HOST>:<PORT>` | Browser-facing API origin used for media and uploads URLs |
| `EXTRA_CORS_ORIGINS` | — | Comma-separated extra origins (for example a LAN address for phone testing) |
| `UPLOAD_DIR` | `storage/uploads` | Local upload directory served at `/uploads` |
| `MEDIA_DIR` | `media` | Curated media directory served at `/media` |
| `JWT_SECRET` | required | Access-token signing key (minimum 32 characters) |
| `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` | — | Optional; when all three are set, admin image uploads go to Cloudinary instead of local disk |
| `INVOICE_DIR` | `storage/invoices` | Generated invoice PDF directory |
| `OWNER_PHONE` / `OWNER_PASSWORD` | — | Owner account created or updated by `bun run seed` |
| `RATE_LIMIT_DISABLED` | — | Test-only switch that skips auth rate limits |

The storefront and admin Vite configs accept `VITE_API_PROXY_TARGET` (default `http://127.0.0.1:4000`) to proxy `/api` in dev and preview mode.

## Development

```bash
bun run dev:api         # API on http://127.0.0.1:4000 (watch mode)
bun run dev:storefront  # storefront on http://localhost:5173
bun run dev:admin       # admin panel on http://localhost:5174
```

Open the storefront at `http://localhost:5173` and the admin at `http://localhost:5174`. Each Vite app proxies `/api` to the API so browser requests are same-origin locally. Both apps are client-rendered React SPAs; the storefront is not a service-worker PWA.

### What is connected

- Storefront reads catalogue, content, delivery zones, settings, reviews and promotions from the API, and submits orders, enquiries, reviews and promo validation to it.
- Admin reads and mutates every operational area through `/api/v1/admin/*`; changes appear immediately in the storefront (for example an announcement published in Content appears in the storefront header, and an order status change appears in Track Order).
- Both apps use the same Origin-scoped refresh cookie and in-memory access token; rotating refresh tokens are handled by each app's API client.

## API overview

Base path `/api/v1`. Responses use `{ success, data, meta }` or `{ success: false, error, meta }`; every response carries `x-request-id`. Paginated lists include page metadata.

| Area | Endpoints |
|---|---|
| Health | `GET /health`, `GET /health/ready` |
| Catalogue | `GET /categories`, `GET /products`, `/products/featured`, `/products/filters`, `/products/:slug`, `/products/:slug/reviews`, `POST /products/:slug/reviews` |
| Content & config | `GET /content/{pages,pages/:slug,faqs,testimonials,announcements}`, `GET /delivery/zones`, `GET /settings` |
| Auth | `POST /auth/{register,login,refresh,logout,change-password}`, `GET/PATCH /auth/me` |
| Account | `/account/addresses` CRUD, `POST /account/recent-delivery` |
| Orders | `POST /orders`, `POST /orders/lookup`, `GET /orders`, `GET /orders/:orderNumber`, `POST /orders/:orderNumber/cancel`, `GET /orders/:orderNumber/invoice`, `POST /promotions/validate` |
| Enquiries | `POST /enquiries/bulk`, `POST /enquiries/contact` |
| Admin | Everything under `/admin/*` (Owner role only): catalogue, inventory, orders, invoices, customers, reviews, promotions, content, delivery zones, enquiries, analytics + CSV export, settings, audit logs, uploads |

Requests and responses use integer paisa for money (`*Minor`), `Asia/Kathmandu` for business dates and `+977` normalized phone numbers. See the Admin screen list below for the operational areas.

### Admin panel areas

Dashboard (overview), Orders, Products, Inventory, Customers, Reviews, Promotions, Content (pages, FAQs, testimonials, announcements), Delivery zones, Enquiries (bulk and contact), Analytics, Settings and audit history.

### Media, uploads and invoices

- Curated product photography is committed under `apps/api/media/products` and served at `GET /media/products/<file>` with `Cross-Origin-Resource-Policy: cross-origin`.
- Admin image uploads (PNG, JPEG, WebP or AVIF data URL, max 5 MB) are stored in `UPLOAD_DIR` and served at `/uploads/<file>`, or uploaded to Cloudinary when its credentials are configured.
- Invoice PDFs are generated with `pdf-lib` into `INVOICE_DIR` and streamed only through authorized order invoice endpoints (Owner or the signed-in customer who owns the order).

## Quality checks and tests

```bash
bun run format:check   # Prettier check
bun run lint           # oxlint
bun run typecheck      # shared build + tsc across all apps and API tests
bun run test           # shared build + storefront, admin and API Vitest suites
bun run build          # shared, storefront, admin and API production builds
bun run verify         # format:check + lint + typecheck + test + build
bun run test:e2e       # Playwright: starts fresh API + both Vite apps, runs all specs
```

Test suites:

- **Storefront unit** (2 files): formatting helpers and cart state.
- **Admin unit** (2 files): formatting helpers and API client envelope/refresh behaviour.
- **API** (4 files): unit/app tests, real HTTP media tests and Supertest integration tests covering auth/session rotation, COD checkout with stock reservation and idempotency, promo rules, guest order lookup, order lifecycle/inventory, admin catalogue contract, reviews and authorization. Integration tests need a replica set (`MONGODB_URI_TEST` or `MONGODB_URI` with a `_test` database); they are cleared between tests.
- **E2E** (Playwright): storefront browsing/checkout/tracking/account, admin order lifecycle with invoice download and storefront tracking, catalogue/inventory, and cross-app admin announcement → storefront header. The suite launches a fresh API with `RATE_LIMIT_DISABLED=true` and fresh Vite servers; stale E2E orders and announcements can be cleared with `bun run cleanup:e2e`.

## Production-mode verification (local)

Hosting is deferred; "production mode" means running the built artifacts locally:

```bash
bun run build
bun run start:api          # node dist/server.js on 127.0.0.1:4000
bun run preview:storefront # vite preview on localhost:5173
bun run preview:admin      # vite preview on localhost:5174
```

Check `http://127.0.0.1:4000/api/v1/health`, `/api/v1/health/ready`, `/media/products/groundnut-oil.jpg`, and both apps' home pages and proxied `/api` requests.

## Continuous integration

`.github/workflows/ci.yml` runs on pushes to `main` and pull requests: Bun 1.3.14 and Node 26, `bun install --frozen-lockfile`, format check, lint, typecheck, tests and production build. An optional E2E job runs when a `MONGODB_URI` repository secret points at a dedicated seeded database; otherwise it is skipped.

## Media credits

All stock photography sources, creators, licences and modifications are recorded in `apps/api/media/IMAGE_CREDITS.md`. Replace the seeded photography with the owner's own product images before launch and keep the credits file accurate.
