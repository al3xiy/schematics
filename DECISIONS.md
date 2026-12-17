# Decisions

Assumptions and deviations made while building Schematics 0.0.1. Newest last.

## 2026-12-14 — Environment

- The initial `.env` had a Groq API key in `DATABASE_URL`. The user supplied the
  correct pooled Neon connection string; the app uses it directly with
  `drizzle-orm/neon-http`.
- The provided env names were `AUTH_URL` and `JWKS_URL`, while the current Neon
  SDK documents `NEON_AUTH_BASE_URL`. `src/lib/auth/server.ts` reads
  `NEON_AUTH_BASE_URL` first and falls back to `AUTH_URL`, so either works.
  `NEON_AUTH_COOKIE_SECRET` was generated locally (32+ characters) and added to
  `.env`; it is a new secret, not a rotated one.
- The LLM is configured through the OpenAI-compatible provider with Groq:
  `LLM_BASE_URL=https://api.groq.com/openai/v1`,
  `LLM_MODEL=openai/gpt-oss-120b`. No model name is hard-coded in app code.
- `drizzle-kit pull` was run once against `neon_auth` and its output committed as
  `src/db/auth-schema.ts`. The normal drizzle config filters to `public`, so
  pushes never touch the managed auth tables.
- App tables reference the session user UUID, but no database foreign key is
  declared to `neon_auth.user`: the managed schema is owned by Neon and may be
  recreated per branch. Ownership is enforced in every server action.

## 2026-12-14 — Dependencies and platform

- The latest `@xyflow/react` is v13, not v12. The editor uses its current
  `NodeChangeset` API; the visual and behavioural requirements are unchanged.
- `@neon/auth` 0.8.2 is used through its Next server entry point. Email and
  password are enabled. GitHub sign-in is not shown because the project could
  not verify that the provider is enabled in the Neon console; the auth client
  supports adding it later without a schema change.
- Fonts for the web come from `next/font/google` (Jost). Static 300/400 WOFF
  files from `@fontsource/jost` are copied to `public/fonts` for the PDF,
  because react-pdf cannot read variable fonts or WOFF2.
- Extra cached AI explanation table `ai_analyses` stores the last review
  explanation by design and content hash so PDF export can include "Analysis"
  without another model call.

## 2026-12-14 — Graph and editor

- Child node positions are stored absolute in the graph, as specified by the
  schema. `flow-adapter.ts` converts them to parent-relative coordinates for
  React Flow and back for persistence.
- Generated graphs include edges in addition to nodes and groups; the blueprint
  requires connections for a usable generated design even though its prose only
  lists nodes and groups for the LLM schema.
- Groups are added from the canvas context menu. Deleting a group unparents its
  children instead of deleting them.
- Undo history stores 50 graph snapshots. Dragging records one snapshot at drag
  start; property and structural edits record one per change.
- Autosave is debounced at 2 seconds for signed-in saved designs. Every 20th
  successful autosave also creates a version snapshot. The latest 30 versions
  are retained.
- Guest drafts are stored under `schematics:draft` and are restored only on a
  blank `/design/new` (not when a template was explicitly opened).
- The 16px grid is enforced with React Flow snap-to-grid and by snapping graph
  writes in the store and dagre layout.

## 2026-12-14 — AI

- Structured generation uses `generateObject` with the ported `GeneratedGraph`
  Zod schema, followed by id/edge validation and dagre layout. The model never
  receives or returns coordinates.
- Review explanations are streamed as plain text and rendered with a small,
  safe markdown renderer (headings, bullets, bold, inline code). No HTML is
  injected.
- Per-user daily quota is checked before the call and incremented with an
  upsert. The check and increment are two statements, so two simultaneous
  requests could briefly exceed the limit by one; this is acceptable for a
  single-user quota in 0.0.1 and is documented rather than adding transactions
  the HTTP driver does not support.
- AI review output is saved to `ai_analyses` after streaming finishes. If the
  save fails, the explanation is still shown; feedback is not blocked.

## 2026-12-14 — PDF and sharing

- PDFs are generated on the Node runtime with `@react-pdf/renderer`, no
  browser. Public designs can be exported by anyone; private designs only by
  the owner. The author cell reads "Shared" for public exports so owner names
  are not leaked.
- Tables use react-pdf's wrapped pages, so long designs paginate without
  truncation. The diagram page uses the stored positions scaled to a single
  landscape page.
- Sharing exposes only the public `/d/[id]` link; no owner email or name is
  shown on public pages. Open Graph metadata uses title, description and tier.
  An OG image was skipped, as allowed by the blueprint.

## 2026-12-14 — Responsive behaviour

- Below 1024px the canvas is read-only and the palette, properties and review
  open in `Sheet`s. A caption tells the user editing works best on a larger
  screen. This deliberately prioritises a legible 360px layout over drag
  editing on touch screens.
- AI actions are hidden or replaced with a sign-in prompt for guests. Guests can
  still draw, review deterministically, undo/redo and keep a local draft.

## 2026-12-17 — Eraser-style pivot (AI chat, dark canvas, nested containers)

- The product direction changed from the light "drafting sheet" editor to an
  Eraser-style AI architecture canvas. The editor and app chrome now use a dark
  theme (dark canvas, panel, elevated surfaces, coloured node borders). The
  print PDF keeps its light, printable drafting-sheet layout.
- Eraser research summary: Eraser uses a full-screen canvas editor with a
  `Document | Both | Canvas` top toggle, a left floating toolbar, persistent
  right-hand AI chat with credit usage and a prompt composer, freeform JSON
  diagrams made of shapes/icons/groups/relationships, nested containers,
  per-element colour, connector labels/styles and daily AI credit limits. The
  app mirrors that workflow; collaboration, billing/Upgrade, file/image upload,
  MCP/API, Git sync, live data sources and non-architecture diagram types remain
  out of scope.
- Schema additions are backwards-compatible within `schemaVersion: 1`:
  `trigger`, `search-api`, `llm-provider`, `email` and `inbox` node kinds;
  `container` group type; optional `color` on nodes and groups; optional
  `parentId` on groups for nested containers; optional markdown
  `document` on the graph. Layout and flow-adapter were extended recursively to
  support nested groups on the 16px grid.
- `GraphNode.color`/`GraphGroup.color` and `Graph.document` are optional so old
  saved designs keep validating. `LlmGeneratedGraph` adds required `title`,
  `summary`, node/group `color` (with `auto`) and group `parentId` (empty string
  for none), normalised to the optional schema fields after generation.
- AI chat uses `POST /api/ai/chat` with `currentGraph` for iterative edits and
  `GET /api/ai/quota` for the credit display. Generation uses the same per-user
  daily quota as the existing generate endpoint. Chat messages are local to the
  editor session; chat history is not persisted in the database.
- Groq's strict structured-output path with `gpt-oss-120b` truncated the graph
  at `maxOutputTokens: 4500` during a live generation test. The generation cap
  was raised to `12000`, and a live test then produced a valid nested, coloured
  graph. This is documented so future schema growth re-checks the cap.
- The editor's title block was removed from the canvas to match the Eraser
  layout; the title/scale/date/revision block is still rendered in exported PDFs.
- Added a fifth template, `daily-research-agent`, recreating the reference
  architecture (nested Next.js app / Agent Loop containers, cron trigger,
  Serper/Tavily, Groq, Resend, inbox, Neon Postgres via Drizzle). The landing
  hero now renders this template as its live drawing.
- The editor removed the permanent left palette column in favour of Eraser's
  floating vertical toolbar plus a toggleable components popover; drag-and-drop
  and click-to-add from the palette still work. Document mode is an editable
  markdown pane; Both mode splits canvas and document.
