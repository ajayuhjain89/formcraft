# Formcraft

> A production-style **form studio** - design conversational forms, share them anywhere, and understand every answer. Built on a type-safe Turborepo (tRPC + Zod + Drizzle) with auto-generated Scalar API docs.

Formcraft is a thoughtful place to build forms worth filling out: a calm, keyboard-first builder, a focused respondent experience, themes, conditional logic, and analytics that actually explain what happened. Respondents never need an account.

---

## ✨ Features

**Form building**

- Dynamic builder with **10 field types**: short text, long text, email, number, single select, multi select, checkbox, rating, date, dropdown
- Per-field configuration: required/optional, min/max, length, regex, options, rating scale, date ranges
- **Dynamic Zod validation** generated from each form's definition — the _same_ validator runs on the client (instant feedback) and the server (enforcement)
- **Conditional logic** (show/hide questions based on answers)
- **Multi-page** forms with progress bar
- **Autosave** drafts as you build
- **7 themes** (clean, midnight, anime, gaming, startup, cinema, tech)

**Sharing & responses**

- Visibility modes — **PUBLIC** (listed in Explore), **UNLISTED** (link only), **UNPUBLISHED** (closed)
- **Password-protected** forms, **custom slugs**, **QR codes**, and embed snippets
- Public submissions with **no login required**, smooth UX, and confirmation states
- **Spam protection**: honeypot, minimum fill-time, per-IP rate limiting, response caps
- Response management + **CSV export**

**Insights**

- Analytics dashboard: views, starts, submissions, **completion funnel**, average time
- 30-day activity time-series and **per-question breakdown** charts (Recharts)
- **Admin** dashboard (role-gated): users, all forms, platform stats

**Platform**

- Email/password auth with **secure HTTP-only cookie sessions** (scrypt) + optional **Google OAuth**
- Backend-enforced ownership & visibility checks everywhere
- **Scalar API docs** auto-generated from the tRPC routers

---

## 🧱 Tech stack

| Layer         | Tech                                                                 |
| ------------- | -------------------------------------------------------------------- |
| Monorepo      | Turborepo + pnpm workspaces                                          |
| Backend       | Express 5 + tRPC 11, `trpc-to-openapi`, Scalar API reference         |
| Frontend      | Next.js 16 (App Router) + React 19, Tailwind v4, shadcn/ui, Recharts |
| Data          | Drizzle ORM + PostgreSQL                                             |
| Validation    | Zod (shared isomorphic `@repo/forms` package)                        |
| Data fetching | TanStack Query + tRPC React                                          |

### Monorepo layout

```
apps/
  api/          Express + tRPC server, Scalar docs, OpenAPI/REST surface
  web/          Next.js app (marketing, auth, dashboard, builder, public renderer)
packages/
  forms/        Isomorphic domain core: field types, dynamic Zod builder, conditional logic, themes
  database/     Drizzle schema, migrations, seed
  trpc/         tRPC context, procedures (public/protected/admin/rate-limited), routers
  services/     Business logic: auth, session, form, response, analytics, admin, rate-limit
  logger/       Winston logger
  eslint-config/, typescript-config/   Shared configs
```

**Why a shared `@repo/forms` package?** Form validation must be identical on the client and the server. `@repo/forms` (depends only on Zod) holds the field-type definitions and a `buildFormZod()` function used by both the React renderer and the server submission handler — one source of truth, zero drift.

---

## 🚀 Quick start

**Prerequisites:** Node ≥ 18, pnpm 9, Docker (for Postgres).

```bash
# 1. Install dependencies
pnpm install

# 2. Create the root .env and symlink it into every workspace
./setup.sh                 # copies .env.example -> .env and links it

# 3. Start Postgres
docker compose up -d

# 4. Apply the schema and seed demo data
pnpm db:migrate
pnpm db:seed

# 5. Run everything (API on :8000, web on :3000)
pnpm dev
```

Open **http://localhost:3000**.

### Demo credentials

| Role    | Email                 | Password    |
| ------- | --------------------- | ----------- |
| Creator | `demo@formcraft.dev`  | `demo1234`  |
| Admin   | `admin@formcraft.dev` | `admin1234` |

The seed creates 5 themed templates, several public forms, and ~30 days of realistic responses & analytics.

### API documentation

With the API running, the auto-generated **Scalar** reference is at:

- Docs: **http://localhost:8000/docs**
- OpenAPI JSON: **http://localhost:8000/openapi.json**
- tRPC endpoint: **http://localhost:8000/trpc**

---

## 📜 Scripts

| Command            | Description                                      |
| ------------------ | ------------------------------------------------ |
| `pnpm dev`         | Run web + API in watch mode                      |
| `pnpm build`       | Build all apps/packages                          |
| `pnpm check-types` | Type-check the entire workspace                  |
| `pnpm lint`        | Lint                                             |
| `pnpm db:generate` | Generate a Drizzle migration from schema changes |
| `pnpm db:migrate`  | Apply migrations                                 |
| `pnpm db:seed`     | Seed demo data (idempotent)                      |

---

## 🔐 Environment variables

A single root `.env` is symlinked into each workspace by `setup.sh`. See [`.env.example`](./.env.example).

| Variable              | Used by  | Notes                                                       |
| --------------------- | -------- | ----------------------------------------------------------- |
| `DATABASE_URL`        | database | Postgres connection string                                  |
| `NODE_ENV`            | api      | `development` or `prod`                                      |
| `PORT`                | api      | API port (default 8000; Railway sets this)                  |
| `BASE_URL`            | api      | Public base URL of the API                                  |
| `APP_SECRET`          | services | HMAC secret for hashing IPs / sessions — set a strong value |
| `API_URL`             | web      | Absolute API origin (server components + Next rewrites)     |
| `NEXT_PUBLIC_API_URL` | web      | Leave **empty** so the browser uses the same-origin `/trpc` |
| `NEXT_PUBLIC_APP_URL` | web      | Public site origin (share links / QR)                       |
| `GOOGLE_OAUTH_*`      | services | Optional — enables Google sign-in when set                  |

> **How auth works across origins:** the browser always talks to the web origin; Next.js **rewrites** proxy `/trpc` and `/api` to the API, so the session cookie stays **first-party** (no third-party-cookie issues). Server Components call the API directly and forward the incoming cookie.

---

## ☁️ Deployment (Vercel + Railway)

This repo ships deploy-ready config. You run the actual deploy from your own accounts.

### API + Postgres → Railway

1. Create a Railway project and add a **PostgreSQL** plugin.
2. New service → deploy from this repo. Railway reads [`railway.json`](./railway.json) and builds with `apps/api/Dockerfile` (build context = repo root).
3. Set service variables: `DATABASE_URL` (from the Postgres plugin), `NODE_ENV=prod`, `BASE_URL=https://<your-api>.up.railway.app`, `APP_SECRET=$(openssl rand -base64 32)`. (`PORT` is provided by Railway.)
4. On deploy, the container entrypoint runs migrations, then starts the API. Seed once with `pnpm db:seed` (locally, pointed at the Railway `DATABASE_URL`) if you want demo data.

### Web → Vercel

1. New Vercel project from this repo; set **Root Directory** to `apps/web` (Vercel auto-detects the pnpm workspace and Next.js).
2. Environment variables:
   - `API_URL=https://<your-api>.up.railway.app`
   - `NEXT_PUBLIC_APP_URL=https://<your-web>.vercel.app`
   - `NEXT_PUBLIC_API_URL=` (empty)
3. Deploy. Next rewrites proxy API traffic to Railway, keeping cookies first-party.

### Self-hosting

`docker compose up -d` provides Postgres locally; the same `apps/api/Dockerfile` runs anywhere that supports Docker.

---

## 📝 License

MIT — built as a portfolio-grade demonstration project.
