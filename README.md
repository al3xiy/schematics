# Schematics

An Eraser-style AI architecture canvas. Describe the product you want in AI chat and Schematics draws the entire architecture — nested containers, services, data stores, external APIs, edges and labels — then you can shape it on the canvas with Eraser-like drawing tools, generate flowcharts, cloud architectures, ERDs and sequence diagrams from the insert menu, document it, review it, share it and export it.

## What it does

- **AI chat → architecture / flowchart:** The right-hand AI chat panel takes a plain-English product description, plans and validates a diagram, lays it out with ELK.js and draws it on the canvas. Follow-up prompts edit the existing diagram and are undoable. Chat threads are saved per file so you can return to them; generation is grounded in the prompt and reports any assumptions explicitly.
- **Eraser-like canvas:** Plain dark infinite canvas with nested containers, colour-coded node cards, cylinder databases, icons, labelled solid and dashed async edges.
- **Freeform drawing tools:** Select, rectangle, ellipse, arrow, line, free draw, text, icon (free Lucide icon picker, 250+ icons), figure/section, comment, shapes (diamond, cylinder, hexagon, document, parallelogram), device frames, code blocks and image insert.
  - Text tool places an inline editable text box immediately; double-click shapes, labels, sections, comments, icons or code blocks to edit their text in place.
  - Shapes have connection handles on all four sides; drag from a handle (in Select, Line or Arrow mode) to connect elements. Connector edges follow moved/resized elements, show blue reconnection endpoints when selected, and endpoints can be dragged to reconnect.
  - Elements use compact default sizes and are resizable with selection resize handles; sizes/positions persist.
  - The right sidebar (AI Chat, Properties, Review, Trade-offs) has a collapse button and a floating Show panel button for a larger canvas.
- **Insert menu (`+` or `/`):**
  - **AI Chat** — open the chat sidebar.
  - **Diagram as Code** — Flow Chart, Cloud Architecture, BPMN, Entity Relationship, Sequence and Freeform; each choice spins up a real example onto the canvas (plus an optional code editor).
  - **Diagram Catalog** — Data Model, Flow Diagram, Architecture Diagram and Sequence Diagram examples (banking application data model, eCommerce, help desk, video streaming, calendar, energy tracking, social network, library, hospital, restaurant, cloud web architecture, serverless API, event-driven orders, bug triage flow, order fulfilment, onboarding, moderation, login/payment/API sequences), each generating its diagram.
  - **Shape, Icon, Device Frame, Figure, Code Block, Image**.
- **Document / Both / Canvas:** Switch the top bar between the diagram canvas, a markdown architecture document, or both side by side.
- **Canvas editing:** Floating toolbar, component palette (drag or click), `Cmd/Ctrl+K` component search, containers, auto-layout, undo/redo, properties, review findings and trade-offs.
- **Review:** 13 deterministic rules find single points of failure, missing caches, exposed datastores and other issues, with optional streamed LLM explanation.
- **Dashboard:** Eraser-style sidebar (Files, Custom Styles, Settings), All / Recents / Private Files tabs, search, quick action cards, recent file table with duplicate/delete/public link actions, and a New File button.
- **Custom Styles:** `/custom-styles` lets you drop example diagrams (or paste a link, or start blank) to create a style; styles are editable (palette, typography, node radius, stroke, style mode), stored in Postgres, and can be applied in the editor.
- **Settings & usage:** `/settings` shows your account/role, configured model, reference free-tier provider limits, and recorded AI usage. There is **no app-side AI request limit**.
- **Persistence & sharing:** Save, autosave, revision snapshots, public read-only artifact links and PDF export. **Copy link** saves/publishes as needed and returns the `/d/[id]` artifact viewer URL, never the build/editor URL. Set `NEXT_PUBLIC_APP_URL` to your deployed Vercel origin for production share links.
- **New File & file menu:** `/design/new` always opens an empty "Untitled File" in Document, Canvas and Both views (no restored draft, no RAG template, no number-of-users selector). Clicking the file name in the top bar opens Rename file / Delete file; delete removes the whole design (or resets an unsaved file). The Schematics logo goes to `/dashboard`.
- **Superuser seed:** `pnpm seed:superuser` creates/updates a `superuser` with a scrypt-hashed Better Auth-compatible password.

The old starter-template feature (`/templates` and `src/lib/templates`) has been removed and replaced by the Diagram Catalog and Diagram as Code presets.

## Stack

- Next.js 16 (App Router, TypeScript strict)
- Tailwind CSS v4 + shadcn/ui
- React Flow (`@xyflow/react`), ELK.js + deterministic column/serpentine layout (AI diagrams), simple-icons (brand icons) and dagre (manual auto-layout)
- Drizzle ORM on Neon Postgres
- Managed Better Auth from Neon
- Vercel AI SDK through an OpenAI-compatible endpoint (configured for Groq)
- Free Lucide icons (`lucide-react`, dynamic icon set)
- `@react-pdf/renderer` for exports
- Vitest for rules, layout, diagram-as-code and preset tests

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
| `NEXT_PUBLIC_APP_URL` | public origin for artifact/share links (set to your Vercel URL in production) |

Create/update app tables (includes `designs`, `design_versions`, `ai_usage`, `ai_analyses` and `custom_styles`):

```bash
pnpm drizzle-kit push
```

The managed auth tables live in the `neon_auth` schema and are not managed by Drizzle. `src/db/auth-schema.ts` is generated with `drizzle-kit pull` for typing and must not be edited by hand.

Seed a superuser:

```bash
SUPERUSER_EMAIL=you@example.com SUPERUSER_PASSWORD='choose-a-strong-password' pnpm seed:superuser
```

The account `alexnjoroge102@gmail.com` has been seeded as a `superuser` in the current database with a hashed password.

Start:

```bash
pnpm dev
```

## Scripts

```bash
pnpm test            # rules, layout, diagram-as-code and preset tests
pnpm typecheck       # TypeScript, strict
pnpm lint            # ESLint
pnpm build           # production build
pnpm start           # production server
pnpm seed:superuser  # create/update a superuser (SUPERUSER_EMAIL, SUPERUSER_PASSWORD)
```

## Routes

`/` landing · `/design/new` (optionally `?preset=<id>`) · `/design/[id]` · `/d/[id]` (artifact viewer) · `/dashboard` · `/settings` · `/custom-styles` · `/custom-styles/[id]` · `/sign-in` · `/sign-up`

AI endpoints: `POST /api/ai/chat` (create or edit an architecture), `POST /api/ai/generate` (structured generation), `POST /api/ai/explain` (streamed review/trade-offs), `GET /api/ai/quota` (today's recorded AI usage count — not a limit).

## Notes

- AI requests are recorded in `ai_usage` for the settings page but are **not limited or rejected** by the app. `/settings` lists reference free-tier limits for the configured Groq models and your usage history.
- AI generation retries retryable structured-output failures and returns `assumptions` separately so unclear points are visible instead of silently invented components.
- Shared artifact links (`/d/[id]`) render the saved graph, freeform annotations and document read-only; `Document | Both | Canvas` works in the viewer. Use `NEXT_PUBLIC_APP_URL` once deployed so copied links use your Vercel domain.
- Drawings (shapes, lines, arrows, freehand, text, icons, sections, comments, code, images, device frames, entity tables) are stored in `graph.annotations`, additive within `schemaVersion: 1`; markdown documents live in `graph.document`.
- Custom styles are stored in `custom_styles` per user; active styles are remembered in `localStorage` and applied to the editor's canvas/chrome variables.
- Autosave runs 2 seconds after a change and snapshots every 20th autosave. The PDF is a print-friendly light export with cover, diagram, component/connection tables and review.
- Product and implementation decisions are recorded in `DECISIONS.md`; `Blueprint.md` is the source of truth.
