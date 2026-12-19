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

## 2026-12-17 — Prompt grounding, no app limits, drawing tools, settings

- Generation prompts were tightened to follow Eraser's process (identify actors,
  triggers, services, data stores and external APIs; group by boundary; connect
  in flow order; check orphans/failure paths/loops) and strict grounding rules:
  never invent monitoring, vector databases, caches, queues, gateways, OAuth,
  replicas or other stack items unless the prompt names them or the described
  flow requires them. Named stack items (Next.js, Neon/Postgres, Drizzle,
  Better Auth, Groq, Zod, Vercel, Tavily/Exa/Serper, OpenStreetMap) are mapped
  consistently; named agent-loop stages become loop nodes; ambiguous points go
  in a separate `assumptions` list instead of being silently added. Tier
  guidance only tunes props on existing components.
- Groq occasionally returned malformed JSON (`json_validate_failed`); generation
  now retries retryable structured-output failures up to 3 attempts with a
  slightly lower temperature before surfacing an error.
- Removed app-side limits: daily AI request enforcement, prompt-length caps,
  node/group caps and graph-prompt caps were removed; AI requests are still
  recorded in `ai_usage` for visibility. Added `/settings` showing the account
  role, configured model, reference free-tier Groq limits from the provider's
  docs, and today/recent request usage. `AI_DAILY_LIMIT` was removed from
  `.env.example`.
- Copy link now produces the public artifact viewer URL `/d/[id]`: for a saved
  private design it enables public sharing first; for an unsaved design it saves
  and shares it before copying and redirects the editor to `/design/[id]`.
- Seeded `alexnjoroge102@gmail.com` as a `superuser` with a scrypt-hashed
  password (Better Auth-compatible `salt:key` format) using
  `scripts/seed-superuser.mjs` (`pnpm seed:superuser`). The plaintext password
  is not stored in the repository. `getSessionUser` now exposes `role`.
- Removed the canvas dot grid and landing-page column rules; the canvas is a
  plain dark surface.
- Added an additive freeform drawing layer to the graph:
  `Graph.annotations` with shapes (rectangle, ellipse, diamond, cylinder,
  hexagon, document, parallelogram), line, arrow, freehand, text, icon, section,
  comment, code, image and device frames. The toolbar now mirrors Eraser's
  select/shape/connector/draw/text/icon/figure/comment tools with keyboard
  shortcuts; properties panel edits annotation text, colour, size, stroke and
  device/image fields.
- Added the Eraser-style insert (`+` / `/`) menu: AI Chat, Diagram as Code
  (working serializer/parser in `src/lib/graph/dsl.ts`), Diagram Catalog (apply
  templates), Shape, Icon (free Lucide dynamic icon picker using
  `lucide-react/dynamic`), Device Frame, Figure, Code Block and Image (file to
  data URL). Existing component palette and architecture graph remain available.
- Annotations are preserved when AI edits the typed graph (AI returns nodes,
  groups and edges; existing annotations and document are retained).

## 2026-12-18 — Diagram Catalog, custom styles, Eraser dashboard, no templates

- Removed the starter-template feature entirely (`src/lib/templates`,
  `/templates`, landing template list, `?template=` loading and template tests).
  The landing hero and new `/design/new?preset=<id>` route now use Diagram
  Catalog / Diagram as Code presets.
- Insert menu Diagram as Code now opens the Eraser submenu: Flow Chart, Cloud
  Architecture, BPMN, Entity Relationship, Sequence, Freeform. Each option
  builds a real example graph on the canvas (flowchart/ERD/sequence use the
  annotation layer with a new additive `table` annotation kind for entity
  tables; cloud architecture uses typed nodes/groups/edges). A secondary "Open
  code editor" link keeps the DSL dialog available.
- Diagram Catalog now shows Eraser-style categories (Data Model, Flow Diagram,
  Architecture Diagram, Sequence Diagram examples) and items; selecting an item
  applies a generated example. Builders live in `src/lib/diagrams/` and are
  tested for schema validity (`presets.test.ts`).
- Dashboard rebuilt as an Eraser-style layout: `AppSidebar` (Files, Custom
  Styles, Settings — Models and AI Presets intentionally absent), All / Recents
  / Private Files tabs, search, quick action cards, file table with Name,
  Location, Created, Edited, Comments, Author and row actions, bottom New File
  button. Existing duplicate/delete/public-link actions are preserved.
- Added the Custom Styles feature matching the dropped-example reference:
  `custom_styles` table (pushed with drizzle-kit), `/custom-styles` generator
  with drag/drop/browse, paste-link and Start blank instead; client-side palette
  extraction from image examples with sensible defaults; `/custom-styles/[id]`
  editor for palette/typography/defaults; "Apply style in editor" stores the
  active style in localStorage and EditorShell applies CSS variables for canvas,
  panels, accent, node radius/stroke/shadow, edge colour and editor font.
- Copy link/share links were verified end-to-end: creating/publishing a design
  from the editor produces `/d/[id]`, which renders the saved diagram and
  annotations read-only, supports Document/Both/Canvas and shows a read-only
  chat placeholder. Share URLs use `NEXT_PUBLIC_APP_URL` when configured so
  production links use the deployed Vercel origin. Viewer AI chat is read-only.

## 2026-12-18 — New File cleanup, file menu, dashboard logo, remove RAG preset

- `/design/new` previously restored an old `schematics:draft` (showing the old
  RAG chatbot template) and showed a scale-tier/"users" selector. Draft restore
  was removed and stale `schematics:draft` is cleared on mount, so New File is
  always an empty "Untitled File" in Document, Canvas and Both views. The scale
  tier selector/badge was removed from the top bar (internal tier defaults to
  prototype).
- The top bar file name is now a dropdown with Rename file and Delete file.
  Delete file confirms and either deletes the saved design (via deleteDesign
  and redirect to `/dashboard`) or resets an unsaved file to an empty canvas.
- The Schematics logo in the editor and signed-in site header now links to
  `/dashboard` instead of the landing page.
- Removed the RAG chatbot architecture preset from the Diagram Catalog and
  replaced the RAG chat example prompt; default new-file title is "Untitled
  File".

## 2026-12-18 — Text editing, resizable elements, connectors, collapsible panel

- Text tool now places an inline textarea immediately focused and editable (with
  a guard so the click that creates it doesn't clear editing via the React Flow
  pane click). Double-clicking text/shapes/labels/sections/comments/icons/code/
  tables enters inline editing; blur commits, empty text annotations are
  removed; Enter commits single-line text, Escape exits editing.
- Freeform elements now have four source connection handles and React Flow runs
  in `ConnectionMode.Loose`, so handles connect in any direction. Connector
  edges are stored in `Graph.edges` with optional `sourceHandle`, `targetHandle`,
  `freeform`, `arrowEnd`, `color` and `strokeStyle` fields (additive within
  schemaVersion 1). Line mode connects without an arrowhead, Arrow/Select mode
  connects with an arrowhead; dragging from handles in Select mode also makes a
  connector. Edges are reconnectable (`edgesReconnectable` + `onReconnect`) and
  show blue endpoint anchors when selected, matching Eraser. Moving or resizing
  elements updates edges because they are anchored to node handles.
- Elements are resizable via React Flow `NodeResizer` on selection (minimum
  24×16, history snapshot on resize start); dimensions changes are written to
  annotation sizes. Default annotation sizes were reduced to compact sizes
  (rectangle 128×64, ellipse 96×96, text 112×32, icon 40×40, etc.) and text
  font defaults to 14px.
- Right panel is collapsible from a button in its tab bar; when collapsed a
  floating "Show panel" button restores it and the canvas takes the full width.
  Top-bar chat toggle still works.
- Added `.annotation-content` selection outline, blue connection handle dots,
  resize handle styling and selected-edge endpoint dot styles.

## 2026-12-18 — AI diagram pipeline (classify → plan → JSON → validate/repair → ELK), persistent chats

- The AI generation path now follows the Eraser-style pipeline: classify
  (`flowchart | architecture | sequence | erd`) → plain-language plan → strict
  `DiagramSchema` JSON → Zod + graph-rule validation with one repair attempt →
  ELK.js layout → React Flow rendering. All model calls stay server-side. JSON
  calls use the AI SDK `generateText` + `Output.json()` JSON response mode
  (`response_format: json_object`); planning uses plain text. The default model
  remains `LLM_MODEL`; the pipeline is injectable (`DiagramModel`) for tests.
- Added `src/lib/diagram/` (`schema.ts`, `sizing.ts`, `layout.ts`, `graph.ts`,
  `prompts.ts`, `generate.ts`). `elkjs` 0.12.2 was added for layout. The model
  never receives or returns coordinates. Layout uses ELK layered + ORTHOGONAL
  edge routing, wrapping for ungrouped flowcharts, nested group containers and
  edge bend points stored as additive `GraphEdge.routing`.
- Schema additions are additive within `schemaVersion: 1`: 8 flow node kinds
  (`start`, `step`, `decision`, `end`, `failure`, `store`, `external`,
  `actor`), optional `GraphNode.detail`/`icon`, `GraphEdge.routing`, and
  `Graph.diagram` metadata (`type`, `direction`, `assumptions`). They are hidden
  from the architecture palette (`CATEGORY_ORDER`), while Properties still edits
  flow labels/details/colours. Existing legacy generation post-processing is
  retained only for compatibility; `/api/ai/generate` and `/api/ai/chat` both
  use the new pipeline.
- New React Flow renderers `DiagramNode` and `DiagramEdge` implement the style
  map (green pills for start/end, blue steps, amber diamond decisions, red
  failures, teal stores, orange externals, grey-blue actors), icon + bold label
  + grey detail, rounded orthogonal edge paths through ELK bend points with
  arrowheads and opaque edge-label chips at the midpoint of the longest
  segment. `fitView` uses `padding: 0.1`. Manual node/group movement and
  auto-layout clear stale ELK routes so edges fall back to smoothstep instead
  of detaching.
- Prompt grounding was tightened after live Groq tests of the encryption prompt:
  planning and emission prompts preserve exact names/limits (`AES-256-GCM`,
  `24h`, `Better Auth`, `R2`, `Python API`), keep the recipient path,
  decision, expiry failure and hourly cleanup path as distinct nodes, and
  include a 12-node reference shape for content-sharing-by-link flowcharts.
  A live Groq run then produced the 12-node acceptance diagram
  (`Sender opens app` → `Sign in` → `Upload image, document or video` →
  `Encrypt content` → `Store ciphertext in R2` → `Generate share link` →
  `Recipient opens link` → `Older than 24h?` → `Fetch from R2 & decrypt` →
  `View / download`, plus `Link expired (410)` and `Hourly cleanup job` with a
  dashed edge). Live edit-mode testing preserved ids/structure and only changed
  the requested step. Chat/generate route `maxDuration` was raised to 120s;
  each LLM call still aborts at 60s.
- Chat history is now persisted per design: new `design_chats` and
  `chat_messages` tables (pushed to `public` with drizzle-kit; ownership checked
  in every server action, cascade delete with the design). `ChatPanel` loads
  the latest chat on open, supports New chat and a Saved chats history list,
  saves each user/assistant message, renames a newly created chat to the
  generated title, and sends `currentGraph` + `currentTitle` for iterative
  edits. Chats on an unsaved `/design/new` file are stored in
  `localStorage` (`schematics:chats:new`) and imported into the DB when the file
  is first saved or shared; deleting an unsaved file clears them.
- Automated tests cover the diagram schema good/bad JSON, layout overlap/clipping
  and edge-crossing checks, repair-once behaviour, edit-context passing, and the
  encryption acceptance prompt end to end with an injected model.

## 2026-12-19 — System design architecture layouts, serpentine flow charts, namespaced icons

- Classifier rules now map "system design", architecture language and technology
  lists (without an explicit "flow chart") to `architecture`, and explicit
  flow-chart wording to `flowchart`. `classifyByRules` is a deterministic guard
  before the LLM call, so the same encryption prompt returns different types
  with "flow chart" vs "system design". The classifier prompt carries the full
  new mapping rules.
- Added the architecture planning and emission prompts from the change request:
  actors, tiers, components with details, labelled connections, 4–7 written
  breakdown steps and assumptions. `DiagramSchema` now has `Tier`, group `tier`,
  namespaced `icon` (`lucide:<name>` / `brand:<slug>`) and `BreakdownSchema`.
  Architecture validation requires 2+ groups, 1+ actor, grouped non-actor nodes,
  group tiers, edge labels, a breakdown and <=14 nodes. A node not mentioned in
  the breakdown is returned as a non-fatal warning. The legacy per-group minimum
  member check is kept for flowcharts but relaxed for architecture tiers so a
  valid single-component Frontend/External tier is allowed.
- `elkjs` is no longer used for architecture placement. `layoutArchitecture`
  builds deterministic columns (actors, then client/frontend/backend/data/
  external groups; 200×64/72 node cards, 240-wide group boxes, 90px gaps,
  vertically centred groups, actors aligned to first connected node, 24px outer
  frame with title tab, breakdown block full-width inside the frame and frame
  height grown to fit). Edge routes use orthogonal elbows through column gaps,
  spread anchors (0.3/0.5/0.7) for shared sides, bottom→top for same-column
  edges, and dashed job→outcome edges.
- Flowcharts without groups, cycles or >2 decisions now use the deterministic
  serpentine placer (`perRow = 4`, or 5 above 12 nodes; alternate LTR/RTL rows;
  row-end vertical elbows; straight connections inside rows). Multi-branch or
  cyclic flowcharts fall back to plain ELK layered without wrapping. Flow node
  widths snap to 140/180/220, labels 12.5px and details 10.5px.
- Added `simple-icons` (CC0) and `DiagramIcon`: resolves `brand:` slugs
  (Next.js, Python, FastAPI, Cloudflare, Postgres, Vercel, Redis, Docker,
  Kubernetes, GitHub) and allowed `lucide:` names, falling back by kind/tier
  with `trash-2` for deletion and `clock` for scheduled steps. Flow rendering
  uses icon + bold label + grey detail; architecture rendering adds a frame
  group, tinted tier columns with headers, actor icon-over-label nodes, and a
  selectable breakdown annotation node. Edge labels are always chips; no free
  text labels are emitted.
- PDF diagram export now uses the real node sizes, draws stored edge routes and
  renders the architecture breakdown block. Canvas fit-to-view waits for
  `useNodesInitialized`, uses `padding: 0.12`, and refits via `ResizeObserver`
  when panels open/close or resize.
- Live Groq checks on the same encryption prompt verified:
  `flow chart` → 12-node serpentine `flowchart` with namespaced icons and
  job→outcome dashed edge; `system design` → 3-tier `architecture` with 2
  actors, 10 nodes, frame, brand icons, labelled edges, dashed cleanup edges and
  a breakdown mentioning every node. Automated tests cover classifier mapping,
  architecture schema/validation/warnings, serpentine and architecture layout,
  generated graph conversion and the flowchart/architecture acceptance prompts.
