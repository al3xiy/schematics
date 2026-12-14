# Schematics

An AI-assisted system design canvas for learning, sharing and critiquing software architectures, with a specialty in LLM and agentic infrastructure.

**v0.0.1 scope:** typed graph editor, deterministic review, AI generation and explanations, templates, saved designs with revisions, public read-only links and PDF export. No billing, capacity math or simulation.

## Stack

- Next.js 16 (App Router, TypeScript strict)
- Tailwind CSS v4 + shadcn/ui
- React Flow v13 and dagre
- Drizzle ORM on Neon Postgres
- Managed Better Auth from Neon
- Vercel AI SDK through an OpenAI-compatible endpoint
- `@react-pdf/renderer` for exports
- Vitest for the rules engine

## Setup

```bash
pnpm install
cp .env.example .env
```

Fill in:

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | pooled Neon Postgres connection string |
| `NEON_AUTH_BASE_URL` | Managed Better Auth URL (`AUTH_URL` is also accepted) |
| `NEON_AUTH_COOKIE_SECRET` | at least 32 characters (`openssl rand -base64 32`) |
| `LLM_BASE_URL` | OpenAI-compatible base URL, e.g. Groq or LiteLLM |
| `LLM_API_KEY` | model provider key |
| `LLM_MODEL` | model id, e.g. `openai/gpt-oss-120b` |
| `AI_DAILY_LIMIT` | per-user daily AI requests (default 30) |
| `NEXT_PUBLIC_APP_URL` | public origin for share links |

Create the app tables:

```bash
pnpm drizzle-kit push
```

The managed auth tables live in the `neon_auth` schema and are not managed by Drizzle. `src/db/auth-schema.ts` is generated with `drizzle-kit pull` for typing and must not be edited by hand.

Start:

```bash
pnpm dev
```

## Scripts

```bash
pnpm test       # rules engine and template tests
pnpm typecheck  # TypeScript, strict
pnpm lint       # ESLint
pnpm build      # production build
pnpm start      # production server
```

## Routes

`/` landing · `/templates` · `/design/new` · `/design/[id]` · `/d/[id]` · `/dashboard` · `/sign-in` · `/sign-up`

## Notes

- Guest drafts live in `localStorage` under `schematics:draft`. Saving, sharing and AI need an account.
- Every save version increments the revision shown in the canvas title block. Autosave runs 2 seconds after a change and snapshots every 20th autosave.
- Pricing, capacity estimation, simulation and scaffold export are deliberately out of scope for 0.0.1.
- Product and implementation decisions made during the build are recorded in `DECISIONS.md`.
