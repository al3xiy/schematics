# Schematics

An Eraser-style AI architecture canvas. Describe the product you want in AI chat and Schematics draws the entire architecture — nested containers, services, data stores, external APIs, edges and labels — then you can shape it on the canvas, document it, review it and export it.

## What it does

- **AI chat → architecture:** The right-hand AI chat panel takes a plain-English product description and returns a complete typed architecture graph. Follow-up prompts edit the existing diagram and are undoable.
- **Eraser-like canvas:** Dark infinite canvas with nested containers (for example an `Agent Loop` inside a `Next.js App` container), colour-coded node cards, cylinder databases, icons, labelled solid and dashed async edges.
- **Document / Both / Canvas:** Switch the top bar between the diagram canvas, a markdown architecture document, or both side by side.
- **Canvas editing:** Left floating toolbar, component palette (drag or click), `Cmd/Ctrl+K` component search, containers, auto-layout, undo/redo, properties, review findings and trade-offs.
- **Deterministic review:** 13 rules find single points of failure, missing caches, exposed datastores and other issues, with an optional streamed LLM explanation.
- **Templates:** classic web app, RAG chatbot, agent with tools, vLLM on Kubernetes and a daily research agent matching the reference architecture.
- **Persistence:** Save, autosave, revision snapshots, duplicate/delete from the dashboard, public read-only share links and PDF export. Guests keep a local draft.

## Stack

- Next.js 16 (App Router, TypeScript strict)
- Tailwind CSS v4 + shadcn/ui
- React Flow (`@xyflow/react`) and dagre
- Drizzle ORM on Neon Postgres
- Managed Better Auth from Neon
- Vercel AI SDK through an OpenAI-compatible endpoint (configured for Groq)
- `@react-pdf/renderer` for exports
- Vitest for rules, templates and layout tests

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
pnpm test       # rules, templates and nested layout tests
pnpm typecheck  # TypeScript, strict
pnpm lint       # ESLint
pnpm build      # production build
pnpm start      # production server
```

## Routes

`/` landing · `/templates` · `/design/new` · `/design/[id]` · `/d/[id]` · `/dashboard` · `/sign-in` · `/sign-up`

AI endpoints: `POST /api/ai/chat` (create or edit an architecture), `POST /api/ai/generate` (structured generation), `POST /api/ai/explain` (streamed review/trade-offs), `GET /api/ai/quota` (today's AI usage).

## Notes

- The AI chat sidebar shows daily AI credits from `AI_DAILY_LIMIT`. Signing in is required for AI, saving and sharing; guests can still draw, review, and keep a local draft under `schematics:draft`.
- Architecture generations use the dark canvas, nested containers, colours and edge labels from the Blueprint. Node kinds, group types, colours and the optional markdown `document` field are additive in the stored graph JSON (`schemaVersion: 1`).
- `daily-research-agent` is the Eraser reference template: Next.js app container with an inner Agent Loop, cron trigger, Serper/Tavily, Groq, Resend, inbox and Neon Postgres via Drizzle.
- Autosave runs 2 seconds after a change and snapshots every 20th autosave. The PDF is a print-friendly light export with cover, diagram, component/connection tables and review.
- Product and implementation decisions are recorded in `DECISIONS.md`; `Blueprint.md` is the source of truth for the current Eraser-style direction.
