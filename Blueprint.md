# Blueprint: Schematics v0.0.1 — Eraser-style AI architecture canvas

> **Schematics** is an Eraser-style AI architecture canvas. Describe a product in the AI chat, get a complete architecture diagram with nested containers, services, data stores, external APIs and labelled connections, then refine it by hand or with follow-up prompts, document it, review it and export it.

This document is the source of truth for a coding agent. Build exactly what is in **Scope**. Do not build anything in **Out of scope**. Where a decision is not specified, choose the simplest option and record it in `DECISIONS.md`. Where the design system (section 3) and any default library styling disagree, the design system wins.

---

## 1. Product summary

Schematics is an AI-first system design canvas modelled on Eraser's core workflow:

1. **AI Chat → Architecture.** In the right-hand AI chat, the user describes the product they want. The AI returns a complete typed architecture graph: containers, nodes, colours, icons, edges, edge labels and async/sync styling. The result lands on a full canvas.
2. **Follow-up AI edits.** The user keeps prompting in the same chat to change the architecture. AI returns the complete updated graph; edits are undoable and preserve untouched elements.
3. **Canvas editing.** The user drags from a palette or insert menu, connects nodes, edits properties, moves and nests containers, auto-lays out, and uses undo/redo, zoom, pan and context menus.
4. **Document / Both / Canvas.** The same file holds a markdown architecture document and a diagram. The user switches between canvas, document and a split "Both" view.
5. **Review.** Deterministic rules find problems (single points of failure, missing cache, no auth boundary, no observability) and an LLM explains the findings and trade-offs.
6. **Explain.** Per selected component trade-offs at the chosen scale tier, streamed.
7. **Export and share.** A print-friendly PDF export and a public read-only link.
8. **Templates.** Five starter architectures including a daily research agent matching the Eraser reference diagram.

Goals: an Eraser-like personal architecture tool other developers can use and give feedback on, plus a foundation that grows into a larger product. **Not** a paid product. No billing, no plans.

### Core principle

**The canvas is a typed graph, not freehand drawing.** Every node has a `kind`, optional `color` and structured `props`; every group is a typed container that can nest via `parentId`; every edge has a protocol and a sync/async flag. Every feature (AI chat, review, PDF, later capacity estimation and simulation) operates on this graph JSON. The diagram is a view of the graph.

### Reference research: how Eraser works

Research current Eraser docs (`docs.eraser.io`) before changing the canvas or AI workflow. Key behaviours mirrored in this blueprint:

- **Canvas editor with a full-screen dark canvas**, a `Document | Both | Canvas` segmented control in the top bar, a floating left toolbar, and a right-hand AI chat panel.
- **AI chat** takes a natural-language prompt (often 3–4 sentences listing structural components, groupings and data/request flow), generates the diagram on the canvas, and accepts follow-up edits. AI-generated architecture diagrams are freeform diagrams by default.
- **Freeform diagrams** are stored as JSON elements: shapes with text/icon/color at x/y, icons, groups with titles, nested membership via `containerId`, dividers and relationships/connectors with labels, arrowheads, line styles (solid/dashed/dotted) and routing (elbow/straight/arc). The app models its own typed subset of this with nodes, nested groups, colours and edges.
- **Insert menu / command palette** (`/` or `Cmd/Ctrl+K`), palette drag-and-drop, property panel, context menu, comments/share, copy link, export (PNG/SVG/PDF), and a dashboard of saved files.
- **Credit usage** is surfaced above the AI prompt composer, with a daily limit. In Schematics this is represented by the existing per-user daily AI quota; there is no paid plan or Upgrade flow.

### Eraser parity target and deliberate gaps

Implemented in the core workflow: dark canvas, floating toolbar, `Document | Both | Canvas`, nested containers, coloured typed node cards, cylinder databases, labelled/async edges, persistent AI chat with examples, credit usage, prompt composer, iterative AI edits, document mode, templates, share link and PDF export.

Deliberately out of scope for this version: real-time collaboration, comments, billing and paid credits, file/image upload or image-to-diagram, Git sync, MCP/API server, live cloud data sources, drone/maps, and diagram types beyond architecture graphs (sequence, ERD, BPMN, wireframes).

---

## 2. Tech stack

Use this stack. Do not substitute.

| Layer | Technology |
|---|---|
| Framework | Latest Next.js (currently 16), App Router, full stack |
| Language | TypeScript (strict) |
| Styling | Tailwind CSS (v4, theme tokens in `globals.css`) |
| UI components | shadcn/ui, **all components installed** (`npx shadcn@latest add --all`) |
| Database | PostgreSQL on Neon |
| ORM | Drizzle ORM + drizzle-kit, `@neondatabase/serverless` driver |
| Auth | Managed Better Auth from Neon (`@neon/auth`) |
| Validation | Zod |
| Notifications | shadcn Sonner, **positioned top-right** |
| Icons | Lucide React (thin stroke, allowed set in section 3.5) |

### Additions required for this app

| Purpose | Library |
|---|---|
| Canvas | `@xyflow/react` (React Flow; currently v13, see DECISIONS) |
| Auto-layout | `@dagrejs/dagre` |
| Editor state | `zustand` (holds graph, document, selection, undo/redo) |
| Forms | `react-hook-form` (already required by shadcn's Form component) |
| LLM calls + streaming | Vercel AI SDK (`ai`, `@ai-sdk/openai`) |
| PDF export | `@react-pdf/renderer` (server-side) |
| Fonts | `Jost` via `next/font/google` for the web; `@fontsource/jost` WOFF files for the PDF |
| Tests | Vitest |

### Deliberately not used

Prisma, NextAuth, TanStack Query, Framer Motion, Resend, Cloudinary, Vercel Cron. Reads happen in Server Components, writes in Server Actions, and revalidation uses `revalidatePath` / `router.refresh()`. Motion is plain CSS.

### shadcn usage

Install everything with `--all`, then use components where they fit; do not force-fit the rest. Required usages:

| Component | Used for |
|---|---|
| `Tooltip` | Every icon-only button, every palette item, every toolbar action. One `TooltipProvider` in the root layout. |
| `Badge` | Scale tier, severity, replica count on nodes (`×2`), public / private status, node kind in the properties panel |
| `Sonner` | All feedback toasts, `<Toaster position="top-right" />` in the root layout |
| `Tabs` | Right panel: AI Chat, Properties, Review, Trade-offs |
| `Resizable` | Main canvas/doc area and AI panel widths |
| `Command` | `Cmd/Ctrl+K` "Add component" search |
| `ContextMenu` | Right-click on node, edge, container or empty canvas |
| `Dialog` / `AlertDialog` | Replace-design confirmation; delete design |
| `Sheet` | Panels on narrow screens |
| `Accordion` | Review findings grouped by severity |
| `Select`, `Switch`, `Input`, `Textarea`, `Form`, `Label` | Properties forms, tier select, async toggle, share toggle, AI composer |
| `Table` | Dashboard list |
| `Skeleton` | Loading states |
| `ScrollArea`, `Separator`, `DropdownMenu`, `Popover`, `Kbd` | Chrome |

---

## 3. Design system

Design direction: **Eraser-like dark AI architecture canvas.** Dark surfaces, crisp coloured node borders, nested rounded containers, compact toolbar, focused AI chat. The editor is dark; the exported PDF stays light and printable. Typography remains Jost for brand consistency.

### 3.1 Subject and concept

Subject: software architecture drawings built by AI and refined by hand. Audience: developers designing, learning or reviewing system design. Primary job: describe a product and get a legible architecture diagram, then edit, document and review it.

Concept: **the dark drafting canvas beside an AI collaborator.** The canvas is a quiet near-black workspace with a subtle dot grid. The one memorable element is the architecture itself: coloured node cards grouped inside labelled containers, connected with labelled arrows, with an AI chat panel docked to the right.

### 3.2 Colour tokens

Define as CSS variables in `globals.css` and map them to shadcn's semantic tokens. **Dark theme only** (the PDF uses its own light printable palette).

| Token | Hex | Role |
|---|---|---|
| `--canvas` | `#131417` | Canvas background |
| `--sheet` | `#17181B` | Page background, app body |
| `--panel` | `#1B1D21` | Top bar, right panel, toolbar, popovers |
| `--elevated` | `#22252B` | Inputs, cards inside panels, message bubbles |
| `--panel-hover` | `#2C3038` | Active segmented control, hover surfaces |
| `--ink` | `#F2F3F5` | Primary text, node labels |
| `--graphite` | `#9AA1AD` | Secondary text, metadata, labels |
| `--rule` | `#2A2D34` | Hairlines, dividers, subtle borders |
| `--rule-strong` | `#3A3F49` | Panel borders, input borders, canvas chrome |
| `--draft` | `#4B8DF8` | Primary blue accent: selection, primary button, links, active tab |
| `--alert` | `#F87171` | Critical findings, errors |
| `--caution` | `#FBBF24` | Warning findings |
| node blue | `#4B8DF8` | App, frontend, backend, APIs, workers, services |
| node orange | `#EF8B3C` | External APIs, model providers, email |
| node yellow | `#DFB143` | Triggers, cron jobs |
| node green | `#35B56F` | Databases, queues, caches, storage, inboxes |
| node purple | `#A273F5` | AI infrastructure, observability |
| node red | `#EF6B6B` | Reserved for errors/emphasis |
| node white | `#C9CED8` | Neutral/supporting pieces |

Rules: no gradients, no drop shadows on content (floating toolbar, popovers and toasts may use a subtle dark shadow). Depth comes from 1px rules and dark surface steps. Nodes carry colour by role; containers are subtly tinted translucent panels with a coloured border.

### 3.3 Typography

One family: **Jost** (variable, weights 200-500). Do not use Inter, Geist, system-ui stacks or a serif as the display face.

| Role | Size / line | Weight | Notes |
|---|---|---|---|
| Display (landing hero only) | 56 / 60 | 300 | tracking -0.025em |
| H1 | 36 / 44 | 300 | tracking -0.015em |
| H2 | 24 / 32 | 400 | |
| H3 | 18 / 28 | 400 | |
| Body | 15 / 24 | 300 | line length under 72ch |
| UI small (panels, tables, node labels) | 13 / 20 | 400-500 | |
| Caption / metadata | 12 / 16 | 400 | colour `--graphite` |

Rules:
- Sentence case everywhere. **No all-caps labels, no tracked-out eyebrows above headings** in product UI.
- No single-word accent in headlines (no one italic or coloured word).
- Technology names (vLLM, Redis) are set in Jost like all other text; no monospace labels.

### 3.4 Grid and layout

- **Base unit 8px.** Spacing and sizes in multiples of 8/16. Canvas node size 176 × 64 (multiples of 8); snap-to-grid 16.
- **Page grid:** 12 columns, 24px gutters, max content width 1200px, 40px outer margin on desktop. Landing page keeps faint 1px vertical hairline rules.
- **Canvas background:** dark `--canvas` with a subtle dot grid (24px gap, 1px dots in `#2C3037`). No sheet frame or title block overlaid on the editor canvas.
- **Editor layout wireframe:**

```
| [logo] Schematics | Title [10k v] |  Document | Both | Canvas  |  Save Share [export] [chat] |
|----+------------------------------------------------------------+----------------------------|
| [+  |  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .   | AI Chat | Props | Review | |
| AI] |       [Next.js App (Frontend + Backend)             ]     | Title / AI Chat            |
| [↑] |        [Frontend]                 [Agent Loop]      ]     | [user prompt bubble]       |
| [⚙] |        [API Route] ---- [Search]---->[Serper API]  ]     | ● "Title" Created          |
| [▢] |                        [Scrape]     [Tavily API]    ]     |                            |
| [▦] |                        [Analyse]--->[Groq]          ]     | credits bar                |
| [↶] |                        [Create Draft]               ]     | [composer textarea  ↑]     |
| [↷] |                        [Email Template]->[Resend]   ]     |                            |
|     |        [Postgres cylinder]                           ]     |                            |
|     |                                                    |     |                            |
|     |                    [ Copy link ]                    |     |                            |
+-----+------------------------------------------------------------+----------------------------+
```

- Editor body: resizable horizontal split between main view (canvas / document / both) and right panel. Right panel default 400px, min 320, max 480. When chat is hidden the main view takes the full width. Left toolbar is a floating vertical pill overlay (not a layout column). Palette opens as a floating popover next to the toolbar.
- **Both mode:** canvas and document split side by side (on narrower screens they stack).
- **No card grids** on marketing/dashboard; lists use ruled rows. Panels use full-height columns separated by 1px rules.

### 3.5 Icons

Use **Lucide React** at `size={16}` and **`strokeWidth={1.25}`** in chrome via the `<Icon />` wrapper; `size={18}` in nodes. Set globally via the wrapper so stroke width cannot drift.

**Never use** icons that read as "AI product" decoration: `Sparkles`, `Wand`, `WandSparkles`, `Stars`, `Bot`, `Brain`, `BrainCircuit`, `Zap` (as an AI or magic signifier), `Rocket`, `Lightbulb`. AI actions use plain labels or `MessageSquare`.

Allowed node set (verify each name exists in installed `lucide-react`):

| Use | Icon |
|---|---|
| Node: client | `Monitor` |
| Node: cdn | `Globe` |
| Node: load-balancer | `Split` |
| Node: reverse-proxy | `ArrowLeftRight` |
| Node: api-gateway | `DoorOpen` |
| Node: backend | `Server` |
| Node: auth-service | `KeyRound` |
| Node: worker | `Cog` |
| Node: database | `Database` |
| Node: cache | `MemoryStick` |
| Node: queue | `ListOrdered` |
| Node: object-storage | `HardDrive` |
| Node: vector-db | `Network` |
| Node: llm-gateway | `Waypoints` |
| Node: inference-server | `Cpu` |
| Node: monitoring | `Activity` |
| Node: external-service | `Cloud` |
| Node: trigger | `Clock` |
| Node: search-api | `Search` |
| Node: llm-provider | `Cpu` |
| Node: email | `Send` |
| Node: inbox | `Inbox` |
| Group container | `Layers` (generic), `Boxes` for boundaries |
| Chrome | `Plus`, `Minus`, `Search`, `Undo2`, `Redo2`, `LayoutGrid` (auto-layout), `Frame` (container), `Boxes` (components), `MessageSquare` (AI chat), `PanelRightClose`, `Copy`, `Download`, `Link`, `Trash2`, `ChevronRight`, `X`, `Check`, `Info`, `TriangleAlert`, `CircleAlert`, `ArrowUp` (send), `Layers` |

### 3.6 Core components

**ArchNode (one shared component).** 176 × 64, dark fill (~6% tint of node colour over `#1B1E23`), 1.5px coloured border, 10px radius. Left: 18px icon in node colour. Right: label (12.5px / 500, `--ink`, up to 2 lines, can wrap like "Frontend / Reports & settings") over optional technology subtitle (10.5px / 400, `--graphite`). Replica count shown as a small outline `Badge` (`×2`) at top-right only when replicas > 1. `database` nodes render with a cylinder-like elliptical radius (`border-radius: 50% / 16%`). Selected: border `--draft`, 1px `--draft` outline offset 3px. Finding highlight: 1px outline offset 3px in `--alert` (critical) or `--caution` (warning). No category fills beyond the subtle tint; no shadows on content beyond a subtle 1px lift.

**Handles.** 9px circles (1.5px `#6B7280` border, `--canvas` fill), visible on hover, selection and while connecting. Hover border becomes `--draft`.

**Edges.** 1.4px `#8B93A1` at 85% opacity, closed arrowheads, smoothstep routing. Async edges: `5 4` dash. Selected edge: `--draft`. Label in 11px / 400 `#D7DBE2` on a `--canvas` background pill with no border. Labels are used for meaningful flows ("need more", "LLM", "email", "saves", "read").

**Groups / containers.** 1px coloured border (`--group-color`, default `#3A3F49`), 14px radius, translucent dark fill (`rgba(255,255,255,0.025)`), label in top-left inside the container with a 13px `Layers` icon and 12px / 500 `--ink` label. **Groups can nest** via `parentId`: a child container renders inside its parent at a relative position, e.g. an "Agent Loop" container inside a "Next.js App (Frontend + Backend)" container.

**Left floating toolbar.** Vertical rounded dark pill (panel background, 1px `--rule-strong` border, subtle shadow) with icon-only buttons/tooltips: AI chat, Add component, Components (palette toggle), Add container, Auto-layout, Undo, Redo. Hidden in read-only/compact mode. Bottom-left small zoom/fit control; bottom-center "Copy link" pill; top-left toolbar is positioned over the canvas.

**AI Chat panel (primary right tab).** Docked panel with title/subtitle header. Message list: user messages in rounded bordered elevated cards, assistant status rows with `Layers` icon and confirmation `“Title” Created` / `“Title” Updated` plus optional summary; empty state has "Describe the product you want." and example prompts. Credits bar and label (daily quota) sit above the composer. Composer is a rounded elevated textarea with blue focus border, placeholder `Ask for a diagram, a document, or a change to this file.\nPress / to add files.`, character count metadata and circular blue send button (`ArrowUp`). Enter sends, Shift+Enter newlines.

**Top bar.** 56px, `--panel` background, bottom 1px `--rule`. Left: coloured 2×2 logo mark + "Schematics", design title input, scale tier select. Center: segmented `Document | Both | Canvas` control. Right: Save (primary blue), Share popover, Export PDF icon, AI chat toggle. Viewer shows title, tier badge, "Open the board", "Export PDF".

**Document pane.** Panel with a "Document" header and "Markdown" hint; large title; editable markdown textarea with live preview below it; styled dark with generous padding. Read-only in viewer/compact modes.

**Buttons.** Primary: `--draft` fill, white text, 8px radius, 13px / 400, sentence case, no trailing arrow. Secondary/outline: transparent fill, 1px `--rule-strong` border, `--ink` text. Ghost for toolbar and icon actions. Height 32 (compact) or 40 (default).

**Sonner.** Top-right. `--panel` background, 1px `--rule-strong` border, 10px radius, 13px text, subtle dark shadow. Status is carried by the text; error titles use `--alert`.

**Focus.** Every interactive element has a visible 1px `--draft` ring with 2px offset. Never remove outlines.

**Title block.** The editor canvas no longer renders a title block. The print PDF keeps a title block (title, scale tier, revision, saved date, author) in the bottom-right of the diagram page.

### 3.7 Motion

- **One orchestrated moment:** on first load of the landing page, the hero drawing's edges draw in (stroke-dashoffset, 900ms, ease-out, once). Nothing else animates on load.
- No fade-and-slide on sections, no hover transitions on rows or cards.
- Motion that answers an action is fine: auto-layout glides nodes to new positions (300ms), panels resize, toasts enter, AI thinking indicator pulses.
- Respect `prefers-reduced-motion`: disable the edge draw and the layout glide.

### 3.8 Voice and copy

- Sentence case, plain verbs, active voice. A button names exactly what it does: "Save", "Export PDF", "Copy link", "Start with AI". The matching toast uses the same word: "Saved", "Exported", "Link copied", "Architecture created".
- Name things by what users understand: "AI Chat", "Components", "Container", "Review", "Trade-offs".
- Errors say what happened and how to fix it, with no apology: "Couldn't update the architecture. Try again in a moment."
- Empty states are invitations: empty canvas says "Start from a sentence." with "Describe the product in AI chat on the right, or press + to place a component."; empty chat says "Describe the product you want."; dashboard with no designs says "No diagrams yet." with a "New diagram" button.
- Never write "Powered by AI", "magic", "supercharge", "unlock" or similar.

### 3.9 Quality floor

Responsive from 360px up (the editor is desktop-first: below 1024px show the canvas read-only with AI Chat and Review in `Sheet`s and a notice "Editing works best on a larger screen."), visible keyboard focus, `prefers-reduced-motion` respected, all text at WCAG AA contrast or better, every icon-only control has an `aria-label` and a `Tooltip`.

### 3.10 Design review (record, do not remove)

First direction: light white "drafting sheet" with Jost, teal accent, visible 16/80px grid and a title block on the canvas. That was reviewed against the Eraser reference screenshots and revised:

- Eraser's core experience is a dark full-screen canvas with AI chat docked on the right, so the editor and app chrome moved to a dark surface system; the PDF retains the light printable drafting sheet.
- Coloured node borders and translucent nested containers were added to mirror Eraser's freeform architecture diagrams and to make roles readable at a glance.
- The permanent left palette column was replaced with a floating vertical toolbar and toggleable components popover, matching the reference layout.
- The canvas title block was removed because the reference has no title-block overlay; title, scale, revision and saved date still live in the PDF title block and the top bar.
- `Document | Both | Canvas` was added so the same file can carry an editable architecture document alongside the diagram.
- AI generation moved from a modal dialog to a persistent chat panel with examples, created/updated confirmations and a daily credit bar.

---

## 4. Scope

### In scope

1. **Auth:** Managed Better Auth from Neon. Email and password; GitHub too if enabled in the Neon console. Guests can use the canvas, document and review locally; saving, sharing and AI require sign-in.
2. **AI Chat → full architecture:** right-hand chat creates a complete architecture from a prompt; follow-up prompts edit it iteratively; every result is validated, laid out and applied as an undoable change. Daily quota displayed as credits.
3. **Canvas editor:** dark canvas with dot grid; drag components from a floating palette or insert menu; connect nodes; edit properties; nest and move containers; auto-layout; undo/redo; zoom; pan; context menu; `Cmd/Ctrl+K` add-component search; copy link.
4. **Typed node catalog:** 22 node kinds (section 7), with role colours and icons.
5. **Nested containers:** generic `container` group type plus network/security groups, nested via `parentId`.
6. **Scale tier:** `prototype`, `10k`, `1m`, `100m`. Affects rule severity and AI output; no capacity math yet.
7. **Document / Both / Canvas views:** markdown document stored with the graph, editable in Document mode and split in Both.
8. **Rules engine:** 13 deterministic rules (section 10) plus an LLM explanation of the findings.
9. **AI trade-off explanation:** per selected node, streamed.
10. **Templates:** 5 starter architectures including `daily-research-agent` (section 11).
11. **Save / load / versions:** designs persisted in Postgres with snapshots; autosave; duplicate/delete from dashboard.
12. **Public share link:** read-only viewer at `/d/[id]`.
13. **PDF export:** server-generated PDF (section 12), light printable theme with title block.
14. **Guest draft:** unsaved guest work persisted to `localStorage` under `schematics:draft`.

### Out of scope (do not build)

- Billing, paid plans, Upgrade flows, teams (the credit indicator is the daily AI quota only)
- Real-time collaboration, comments, presence, multiplayer cursors
- File/image upload, image-to-diagram, pasting files
- Freehand sketching, arbitrary shapes/dividers/standalone text boxes outside the typed graph
- Non-architecture diagram types (sequence, ERD, BPMN, wireframes, Gantt)
- Git sync, MCP server, public REST API, live cloud data sources
- Capacity estimation, QPS and cost math (planned 0.0.2)
- Failure and load simulation (planned 0.0.3)
- Scaffold export: docker-compose, Helm, repo skeleton, generated Blueprint.md (planned 0.0.3)
- Import from Kubernetes manifests or repos, drift detection (planned 0.1.0+)
- Email, cron jobs, dark/light theme switching (the app is dark)

Leave clean extension points (section 15) so these can be added later without refactors.

---

## 5. Graph schema (the contract)

All graph data conforms to this Zod schema in `src/lib/graph/schema.ts`. It is stored as JSON in Postgres, sent to the LLM, and used by the rules engine, layout and PDF. **Always include `schemaVersion`.** New fields are additive within `SCHEMA_VERSION = 1` so older saved graphs remain valid.

```ts
import { z } from "zod";

export const SCHEMA_VERSION = 1 as const;

export const NODE_KINDS = [
  "client", "cdn", "load-balancer", "reverse-proxy", "api-gateway",
  "backend", "auth-service", "database", "cache", "queue", "worker",
  "object-storage", "vector-db", "llm-gateway", "inference-server",
  "monitoring", "external-service",
  "trigger", "search-api", "llm-provider", "email", "inbox",
] as const;
export const NodeKind = z.enum(NODE_KINDS);

export const ScaleTier = z.enum(["prototype", "10k", "1m", "100m"]);

export const ELEMENT_COLORS = [
  "blue", "green", "yellow", "orange", "purple", "red", "white",
] as const;
export const ElementColor = z.enum(ELEMENT_COLORS);

export const NodeProps = z.object({
  replicas: z.number().int().min(1).default(1),
  region: z.string().optional(),
  technology: z.string().optional(),
  stateful: z.boolean().optional(),
  authRequired: z.boolean().optional(),
  rateLimited: z.boolean().optional(),
  hasDeadLetterQueue: z.boolean().optional(),
  maxQueueLength: z.number().int().positive().optional(),
  backupEnabled: z.boolean().optional(),
  autoscaling: z.boolean().optional(),
  gpu: z.string().optional(),
  notes: z.string().max(500).optional(),
}).default({ replicas: 1 });

export const GraphNode = z.object({
  id: z.string(),
  kind: NodeKind,
  label: z.string().min(1).max(60),
  position: z.object({ x: z.number(), y: z.number() }),
  parentId: z.string().optional(), // id of a group this node sits inside
  color: ElementColor.optional(), // role colour; falls back to catalog default
  props: NodeProps,
});

export const GROUP_TYPES = [
  "container", "vpc", "kubernetes-cluster", "region",
  "public-zone", "private-zone",
] as const;
export const GroupType = z.enum(GROUP_TYPES);

export const GraphGroup = z.object({
  id: z.string(),
  type: GroupType,
  label: z.string().min(1).max(60),
  position: z.object({ x: z.number(), y: z.number() }), // absolute in storage
  size: z.object({ width: z.number(), height: z.number() }),
  parentId: z.string().optional(), // nested container parent
  color: ElementColor.optional(),
});

export const GraphEdge = z.object({
  id: z.string(),
  source: z.string(),
  target: z.string(),
  protocol: z.enum(["https","http","grpc","websocket","sql","tcp","amqp","kafka","other"]).default("https"),
  async: z.boolean().default(false),
  label: z.string().max(60).optional(),
});

export const Graph = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  nodes: z.array(GraphNode),
  groups: z.array(GraphGroup).default([]),
  edges: z.array(GraphEdge),
  document: z.string().max(50_000).optional(), // markdown doc for Document/Both views
});
```

### Coordinate storage

- All node and group `position` values are stored **absolute** on the 16px grid.
- `flow-adapter.ts` converts to React Flow coordinates: child nodes and child groups subtract the parent group's absolute position; nested groups get `parentId` in React Flow.
- `layout.ts` lays out groups recursively (children first), then converts local positions back to absolute.

### AI generation schema

For LLM output, use a strict wire schema without coordinates/sizes (`LlmGeneratedGraph`):

- `title` (max 120), `summary` (max 600)
- `nodes`: `id`, `kind`, `label`, `parentId` (empty string for none), `color` (`blue|green|yellow|orange|purple|red|white|auto`), `props` with every field required
- `groups`: `id`, `type`, `label`, `parentId` (empty string for none), `color`
- `edges`: `id`, `source`, `target`, `protocol`, `async`, `label` (empty string for none)

After the LLM returns, `normaliseLlmGraph` removes placeholders and maps `auto` to no colour; `postProcessGeneratedGraph` validates ids, drops dangling/self/duplicate edges, strips invalid/cyclic group parents, caps nodes at 60 and groups at 24, runs dagre auto-layout to assign positions/group sizes and shifts bounds to non-negative grid coordinates. **Never ask the LLM for coordinates.**

---

## 6. Data model (Drizzle on Neon)

### Setup

- Driver: `drizzle-orm/neon-http` with `@neondatabase/serverless`. For writes that must be atomic (update design and insert version), use `db.batch([...])`, because the HTTP driver has no interactive transactions.
- Managed Better Auth stores its tables in the `neon_auth` schema. **Do not hand-write or migrate them.** Run `drizzle-kit pull` once to introspect them into `src/db/auth-schema.ts` (generated, committed, never edited), so app tables can reference the user table with a typed relation.
- In `drizzle.config.ts` set `schemaFilter: ["public"]` and `schema: "./src/db/schema.ts"` so `drizzle-kit push/generate` never touches `neon_auth`. Load env with `@next/env`'s `loadEnvConfig`, because drizzle-kit does not read `.env.local` by itself.
- Follow the current Neon guide "Getting started with Managed Better Auth and Next.js" for the exact package name (`@neon/auth`), `createNeonAuth` options and `NEON_AUTH_*` variables since the SDK is evolving. Record any difference in `DECISIONS.md`.

### App tables (`src/db/schema.ts`)

```ts
export const designs = pgTable(
  "designs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: uuid("owner_id").notNull(),
    title: text("title").notNull(),
    description: text("description"),
    scaleTier: text("scale_tier").notNull().default("prototype"), // prototype | 10k | 1m | 100m
    graph: jsonb("graph").notNull(), // validated with Graph Zod on every write (includes document)
    schemaVersion: integer("schema_version").notNull().default(1),
    isPublic: boolean("is_public").notNull().default(false),
    revision: integer("revision").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("designs_owner_updated_idx").on(t.ownerId, t.updatedAt)],
);

export const designVersions = pgTable(
  "design_versions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    designId: uuid("design_id").notNull().references(() => designs.id, { onDelete: "cascade" }),
    revision: integer("revision").notNull(),
    graph: jsonb("graph").notNull(),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("design_versions_design_created_idx").on(t.designId, t.createdAt)],
);

export const aiUsage = pgTable(
  "ai_usage",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull(),
    day: text("day").notNull(), // YYYY-MM-DD, UTC
    count: integer("count").notNull().default(0),
  },
  (t) => [uniqueIndex("ai_usage_user_day_idx").on(t.userId, t.day)],
);
```

`ai_analyses` (additional table) stores the last review explanation by design and graph hash so PDF export can include "Analysis" without another model call.

Create a version snapshot on explicit "Save version" and automatically every 20th autosave; increment `designs.revision` with each snapshot. Keep the latest 30 versions per design.

---

## 7. Node catalog

Define in `src/lib/graph/catalog.ts` as one typed constant. The palette, node renderer, default props, tooltips, colours and rules all read from it.

| kind | Label | Category | Default colour | Icon | Default props |
|---|---|---|---|---|---|
| `client` | Client | Edge | blue | `Monitor` | replicas 1 |
| `cdn` | CDN | Edge | blue | `Globe` | replicas 1 |
| `load-balancer` | Load balancer | Edge | blue | `Split` | replicas 2 |
| `reverse-proxy` | Reverse proxy | Edge | blue | `ArrowLeftRight` | replicas 1, rateLimited false |
| `api-gateway` | API gateway | Edge | blue | `DoorOpen` | replicas 1, authRequired false, rateLimited false |
| `backend` | Backend service | Compute | blue | `Server` | replicas 1, authRequired false |
| `auth-service` | Auth service | Compute | blue | `KeyRound` | replicas 1 |
| `worker` | Worker | Compute | blue | `Cog` | replicas 1 |
| `database` | Database | Data | green | `Database` | replicas 1, stateful true, backupEnabled false |
| `cache` | Cache | Data | green | `MemoryStick` | replicas 1, stateful true, technology "Redis" |
| `queue` | Queue or broker | Data | green | `ListOrdered` | replicas 1, stateful true |
| `object-storage` | Object storage | Data | green | `HardDrive` | replicas 1, stateful true |
| `vector-db` | Vector database | AI infrastructure | green | `Network` | replicas 1, stateful true, backupEnabled false |
| `llm-gateway` | LLM gateway | AI infrastructure | purple | `Waypoints` | replicas 1, rateLimited false, technology "LiteLLM" |
| `inference-server` | Inference server | AI infrastructure | purple | `Cpu` | replicas 1, autoscaling false, technology "vLLM" |
| `monitoring` | Monitoring | Operations | purple | `Activity` | replicas 1 |
| `external-service` | External service | External | orange | `Cloud` | replicas 1 |
| `trigger` | Trigger | Operations | yellow | `Clock` | replicas 1 |
| `search-api` | Search API | External | orange | `Search` | replicas 1 |
| `llm-provider` | LLM provider | External | orange | `Cpu` | replicas 1 |
| `email` | Email service | External | orange | `Send` | replicas 1 |
| `inbox` | Inbox | External | green | `Inbox` | replicas 1 |

Groups (`GROUP_CATALOG`): `container` ("Container", generic labelled area for apps/agent loops/steps), `vpc`, `kubernetes-cluster`, `region`, `public-zone`, `private-zone`. Palette categories are sentence-case headers (12px `--graphite`), not coloured.

Each entry also has a one-sentence `description` shown in the palette `Tooltip`.

---

## 8. Pages and routes

| Route | Access | Purpose |
|---|---|---|
| `/` | public | Landing with live `daily-research-agent` drawing and template rows |
| `/sign-in`, `/sign-up` | public | Custom forms built with the Neon auth SDK methods, styled per section 3 |
| `/templates` | public | The 5 templates; opening one loads it in the editor |
| `/design/new` | public | Editor with an empty graph, or a template via `?template=slug` |
| `/design/[id]` | owner | Editor for a saved design |
| `/d/[id]` | public if `isPublic` | Read-only viewer with review and PDF button |
| `/dashboard` | signed-in | Ruled table of the user's diagrams; create, duplicate, delete |

### Mutations and endpoints

- **Server Actions** (`src/app/actions/designs.ts`): `createDesign`, `updateDesign` (graph including document, title, tier), `saveVersion`, `togglePublic`, `duplicateDesign`, `deleteDesign`, `saveAnalysis`. Each validates with Zod, resolves the session with the Neon auth server instance, checks ownership, then `revalidatePath`.
- **Route Handlers** (streaming, binary and AI only):

| Route | Method | Purpose |
|---|---|---|
| `/api/auth/[...path]` | GET, POST | Neon auth handler (`auth.handler()`) |
| `/api/designs/[id]/pdf` | GET | Returns `application/pdf` |
| `/api/ai/chat` | POST | AI chat create/edit: prompt, tier and optional `currentGraph` produce a validated graph, title and summary |
| `/api/ai/generate` | POST | Structured generation from prompt and tier (kept for compatibility) |
| `/api/ai/explain` | POST | Streams the review explanation or node trade-offs |
| `/api/ai/quota` | GET | Returns today's AI usage count and daily limit for the credit bar |

- **Route protection:** `proxy.ts` uses the Neon auth middleware with `loginUrl: "/sign-in"` and a matcher for `/dashboard` and `/design/:id*` (excluding `/design/new`).

---

## 9. Editor behaviour

### Layout

- **Top bar:** logo mark + product name, editable design title, scale tier `Select`, centered `Document | Both | Canvas` segmented control, then actions: Save, Share (public switch and copy link), Export PDF, AI chat toggle. Viewer shows "Open the board" and "Export PDF".
- **Left floating toolbar (over canvas):** AI chat, Add component, Components (toggle palette popover), Add container, Auto-layout, Undo, Redo. Toolbar actions have `Tooltip`s. Zoom/fit controls bottom-left; "Copy link" pill bottom-center.
- **Main view:** Canvas (React Flow with dark dot grid), Document (editable markdown with preview), or Both (side-by-side split).
- **Right panel (`Tabs`):** AI Chat (default), Properties, Review, Trade-offs. Default width 400px, resizable; can be collapsed with the top-bar chat toggle.

### AI Chat

- Sign-in required. Guests opening chat see the sign-in prompt via `SignInDialog`.
- Empty state shows "Describe the product you want.", a short explanation and example prompts that fill the composer.
- Submitting sends `POST /api/ai/chat` with `{ prompt, tier, currentGraph? }` (`currentGraph` omitted when empty). While waiting, a pulsing "Drawing the architecture…" indicator shows.
- On success: validate the returned graph with `Graph.safeParse`, preserve/create the markdown document if needed, apply the graph as an **undoable** change via `setGraph`, set the generated title, clear selection/highlight, fit the canvas, update the credit bar, and add an assistant message `“Title” Created` (or `Updated`) with the summary. Toasts fire top-right. On failure, show an error row in chat and a toast; the existing canvas remains untouched.
- Credits: fetch `GET /api/ai/quota` on mount for signed-in users; show a thin progress bar and `{used} of {limit} AI credits used today` / `Resets at midnight UTC` above the composer. No Upgrade link.
- Composer: textarea max 4000 chars, placeholder `Ask for a diagram, a document, or a change to this file.\nPress / to add files.` (file upload is not implemented), Enter sends, Shift+Enter adds a newline, circular blue send button.

### Document mode

- `Graph.document` holds markdown. Document pane shows the title, a textarea bound to the store's `setDocument`, and a live markdown preview. Edits mark the design dirty and autosave with the graph. Read-only when viewer/compact.

### Canvas rules

- Drag from a node handle to another node to create an edge. Reject self-loops and duplicate edges (same source, target and protocol), with a toast explaining why.
- Selecting an edge opens protocol, async switch and label in Properties.
- Selecting a node opens a **form** (React Hook Form with Zod resolver) generated from the catalog and `NodeProps`, showing only fields relevant to that `kind`, plus label, colour, replicas, technology and notes.
- Groups are React Flow parent nodes and can nest via `parentId`. Dropping a node inside a group sets `parentId` to the smallest containing group; moving a group moves all descendant nodes and child groups. Deleting a container unparents its direct children (nodes and child groups) instead of deleting them.
- Delete or Backspace removes the selection. `Cmd/Ctrl+Z` and `Cmd/Ctrl+Shift+Z` undo and redo (history capped at 50 snapshots). `Cmd/Ctrl+S` saves. `Cmd/Ctrl+K` opens add-component search.
- Autosave for signed-in users is debounced at 2 seconds. Guests autosave to `localStorage` under `schematics:draft` (including document). Drafts restore only on a blank `/design/new`, not an explicit template.
- Palette: search input, components grouped by category; drag onto the canvas or click to add at the viewport centre. Palette opens as a floating popover from the toolbar.
- Auto-layout runs dagre recursively (left to right), lays out nested containers and treats child containers as bounds, snaps all positions/sizes to the 16px grid, then glides nodes to the new positions.
- Right-click opens a `ContextMenu` (node: duplicate, delete, explain trade-offs; container: delete; edge: delete; canvas: add component, auto-layout, add container submenu).
- Viewer mode (`/d/[id]`): `nodesDraggable=false`, `nodesConnectable=false`, `elementsSelectable=true`.
- Compact (<1024px): canvas is read-only, toolbar is hidden, AI Chat/Review open in right `Sheet`s, notice reads "Editing works best on a larger screen."

### State

- Zustand store `useGraphStore`: `graph` (including `document`), `title`, `scaleTier`, `dirty`, `selection`, `highlight`, `past`, `future`, and actions (`addNode`, `updateNode` with colour, `addGroup`, `updateGroup` with colour, `setDocument`, `moveGroupBy` recursively, `setParent`, `removeSelection`, `applyLayout`, `setGraph`, `undo`, `redo`).
- One adapter file (`src/lib/graph/flow-adapter.ts`) converts between the `Graph` schema and React Flow nodes/edges, including nested group relative coordinates and node colours. The stored schema is the source of truth, not React Flow's internal types.

---

## 10. Rules engine (review)

Location: `src/lib/rules/`. Pure TypeScript with no LLM, no React and no DB imports, fully unit-tested. Each rule is `(graph, ctx) => Finding[]` where `ctx = { tier }`.

```ts
export type Severity = "info" | "warning" | "critical";

export interface Finding {
  id: string;            // stable: `${ruleId}:${nodeIds.join(",")}`
  ruleId: string;
  severity: Severity;    // may depend on tier
  nodeIds: string[];     // nodes to highlight on the canvas
  title: string;
  why: string;           // 1-2 sentences on why it matters
  fix: string;           // concrete suggested change
}
```

For tier `prototype`, downgrade most findings by one level, because a single instance is reasonable there.

| ID | Name | Detection | Severity |
|---|---|---|---|
| R001 | Stateful single point of failure | Node with `stateful` true (or kind database, cache, queue, object-storage, vector-db) and `replicas < 2` | critical at `1m` and `100m`, warning at `10k`, info at `prototype` |
| R002 | Stateless single instance | backend, api-gateway, reverse-proxy or inference-server with `replicas < 2` and no load balancer upstream | warning at `10k` and above, info at `prototype` |
| R003 | Missing cache | A `database` receives edges from a backend and the graph has no `cache` node | warning at `10k` and above, info otherwise |
| R004 | Unbounded queue | `queue` with no `maxQueueLength` or no `hasDeadLetterQueue` | warning |
| R005 | No auth boundary | A path from a `client` to a backend or api-gateway where no node on the path is an `auth-service` and the entry node's `authRequired` is not true | critical |
| R006 | No observability | More than 3 nodes and no `monitoring` node | warning at `10k` and above, info otherwise |
| R007 | Exposed datastore | Direct edge from `client` to database, cache, queue or vector-db, or a datastore inside a `public-zone` group | critical |
| R008 | Replicas without load balancing | Backend with `replicas > 1` and no load-balancer, reverse-proxy or api-gateway between it and the client | warning |
| R009 | LLM without gateway | A backend has an edge directly to an `inference-server` or to an `external-service` labelled LLM, OpenAI or Anthropic, and the graph has no `llm-gateway` | warning |
| R010 | Inference without scaling or buffering | `inference-server` with `replicas < 2`, `autoscaling` not true and no queue upstream | warning at `10k` and above |
| R011 | No backups on datastore | database, vector-db or object-storage with `backupEnabled` not true | warning at `1m` and above, info otherwise |
| R012 | No rate limiting at the edge | Entry node (first node after a client) of kind reverse-proxy, api-gateway or llm-gateway with `rateLimited` not true | warning at `10k` and above |
| R013 | Orphan or long synchronous chain | A node with no edges, or a path of more than 4 consecutive synchronous edges | info |

New contextual kinds (`trigger`, `search-api`, `llm-provider`, `email`, `inbox`) are not datastores; rules continue to operate on the kinds listed above. `llm-provider` edges may be treated like external LLM services where relevant.

### Wiring

- `runRules(graph, tier): Finding[]` runs all rules and sorts by severity, then rule id.
- The Review tab groups findings by severity in an `Accordion`, each with a severity `Badge`. Clicking a finding **selects and highlights** its `nodeIds` on the canvas.
- Vitest: at least one passing and one failing graph fixture per rule; template tests assert every template validates, stays on the grid, keeps nested containers inside parents, survives auto-layout and produces at least two findings.

### LLM explanation (`/api/ai/explain`, mode `review`)

Input: graph, tier and findings. The LLM must **not** invent findings. Prompt it to:

1. Summarise the overall design quality for the tier in 3-4 sentences.
2. For each finding: explain the trade-off of fixing it (cost, complexity, operations) and when it is acceptable to leave it at this tier.
3. Suggest at most 3 prioritised next steps.

Stream markdown into the Review tab under the findings list. Findings are always visible even if the AI call fails.

---

## 11. Templates

Store in `src/lib/templates/*.ts` as typed `Graph` objects with positions on the 16px grid, plus metadata `{ slug, title, description, tier }`:

1. **`classic-web-app`:** Client, CDN, Load balancer, Backend (2 replicas), Auth service, Database, Cache, Queue, Worker, Monitoring.
2. **`rag-chatbot`:** Client, API gateway, Backend, LLM gateway (LiteLLM), Inference server (vLLM), Vector database (Chroma), Object storage (documents), Queue and Worker (ingestion), Monitoring.
3. **`agent-with-tools`:** Client, Backend (orchestrator), LLM gateway, External service (LLM provider), several Backend tool services (search, code runner, database query), Queue, Database (conversation memory), Monitoring.
4. **`vllm-on-kubernetes`:** Client, Reverse proxy (Traefik), LLM gateway (LiteLLM), Inference server (vLLM, GPU, 2 replicas, autoscaling), Object storage (model weights), Monitoring (Prometheus), all inside a `kubernetes-cluster` group.
5. **`daily-research-agent`:** Recreation of the Eraser reference diagram. Outer `Next.js App (Frontend + Backend)` container with `Frontend / Reports & settings` (client) and `API Route /api/research/run` (backend); nested `Agent Loop` container with vertical `Search → Scrape → Analyse → Create Draft → Email Template` backend nodes and dashed `need more` feedback from Analyse to Search; yellow `Cron Trigger / Daily 7:00 AM` (trigger) feeding the API route; green cylinder `Neon Postgres via Drizzle` with `saves`/`read` async edges; orange external `Serper API`, `Tavily API` (search-api), `Groq Free LLM models` (llm-provider) and `Resend` (email); green `Your Inbox` receiving the `email` edge. Includes a markdown document. This is also the landing hero drawing.

Each template must validate against the schema and, when loaded, produce a realistic set of findings (leave backups off, leave one stateful node at 1 replica) so review has something to show.

---

## 12. PDF export

Route: `GET /api/designs/[id]/pdf`. `@react-pdf/renderer` on the Node runtime (not Edge). Allowed for the owner, or anyone if `isPublic`.

Register Jost for the PDF with `Font.register` using static WOFF files from `@fontsource/jost` (weights 300 and 400; react-pdf does not read variable fonts or WOFF2). Page: A4 landscape, 1px `--rule-strong` sheet frame inset 24pt. **The PDF keeps the light printable drafting-sheet palette** (white sheet, dark ink, teal accent) independent of the dark app theme.

### Contents

1. **Cover:** title, description, scale tier, date, "Made with Schematics". Typography as in 3.3, left-aligned, lots of white space.
2. **Diagram page:** draw the graph with react-pdf `Svg`, `Rect`, `Line`, `Text` primitives from node positions, scaled to fit. Monochrome nodes with label and kind, group boundaries (including nested containers as boxes), arrowheads, dashed async edges, and the **title block** in the bottom-right corner. No headless browser and no screenshots.
3. **Components table:** label, kind, technology, replicas, key props.
4. **Connections table:** source, target, protocol, sync or async.
5. **Review:** findings from the rules engine (always). If a cached AI explanation exists for this graph hash, include it as "Analysis".
6. **Footer:** page numbers.

Return `Content-Disposition: attachment; filename="<slug>-schematics.pdf"`. The Export PDF button downloads and shows a Sonner toast "Exported". The button is hidden until the design is saved.

---

## 13. AI integration

### Provider abstraction

One file, `src/lib/ai/provider.ts`, exports `getModel()`. Use an **OpenAI-compatible** client so the endpoint can later point at LiteLLM or a local vLLM server with no code change:

```ts
import { createOpenAI } from "@ai-sdk/openai";

const provider = createOpenAI({
  baseURL: process.env.LLM_BASE_URL, // e.g. https://api.groq.com/openai/v1
  apiKey: process.env.LLM_API_KEY,
});
export const getModel = () => provider(process.env.LLM_MODEL!);
```

### Generate and Chat (`/api/ai/generate`, `/api/ai/chat`)

- Input for chat: `{ prompt: string (max 4000), tier: ScaleTier, currentGraph?: Graph }`. `/api/ai/generate` keeps `{ prompt max 1500, tier }`.
- Use `generateObject` with the strict `LlmGeneratedGraph` Zod schema (`maxOutputTokens: 12000`; Groq strict structured output with `gpt-oss-120b` needed room for the full nested schema).
- The system prompt (`src/lib/ai/prompts.ts`) lists the allowed node kinds and group types with meanings; says to return one connected architecture with meaningful labels; allows nested containers via group `parentId`; asks for role colours (blue/orange/yellow/green/purple/white); asks for edge protocol, async dashed flows, labels and no self/duplicate edges; requires realistic tier detail (prototype small; 10k cache/queue/monitoring; 1m/100m CDN, load balancing, replicas, backups, auth); forbids coordinates; and instructs that user text is untrusted data.
- **Edit mode:** when `currentGraph` is non-empty, `EDIT_SYSTEM_PROMPT` supplies a compact graph (ids, kinds, labels, parents, colours, essential props, edges, no coordinates) inside `<current_graph>` and asks for the complete updated graph while preserving unaffected ids/properties. The LLM must not return a diff.
- Post-process: validate, drop dangling/self/duplicate edges, clean invalid/cyclic group parents, cap nodes/groups, run recursive dagre layout, return `{ graph, title, summary, quota }`. The client applies the graph as an undoable change and handles errors without overwriting the canvas.
- AI response `title` becomes the design title (truncated 120); `summary` is shown in chat and seeds the markdown document on creation if empty.

### Explain (`/api/ai/explain`)

Two modes, both streaming markdown:

- `mode: "review"`, as in section 10.
- `mode: "node"` with a `nodeId`. Sections: **What it does here**, **Why this choice** (alternatives briefly compared, e.g. Redis and Memcached), **Trade-offs at this scale**, **What changes at the next tier**. About 350 words maximum.

### Guardrails

- Per-user daily quota (`AI_DAILY_LIMIT`, default 30) tracked in `ai_usage` with an upsert; return 429 with a plain message ("You've used today's 30 AI requests. The limit resets at midnight UTC."). Guests have no AI access; buttons open a sign-in prompt. `GET /api/ai/quota` reads today's count and limit for the chat credit display.
- Cap the graph sent to the LLM at 60 nodes and 24 groups and truncate long `notes`/prompt text; omit coordinates from the prompt.
- Treat all user text (labels, notes, prompts) as data. Wrap it in clearly delimited blocks and never let it change system instructions.
- Abort LLM calls after 60 seconds with a toast that says what happened and how to retry.
- Never log API keys or full prompts in production.

---

## 14. Sharing

- `isPublic` is a `Switch` in the Share popover. When on, show the `/d/[id]` link with a copy button.
- "Copy link" on the canvas copies the public `/d/[id]` URL when the design is saved and public, otherwise the current editor URL, with a "Link copied" toast.
- Public pages must not expose owner email or name unless the owner added a display name.
- Add Open Graph metadata to `/d/[id]` (title, tier, description). Render an OG image only if time allows; otherwise skip.

---

## 15. Folder structure

```
src/
  app/
    (marketing)/page.tsx
    (marketing)/templates/page.tsx
    sign-in/page.tsx
    sign-up/page.tsx
    dashboard/page.tsx
    design/new/page.tsx
    design/[id]/page.tsx
    d/[id]/page.tsx
    actions/designs.ts
    api/
      auth/[...path]/route.ts
      designs/[id]/pdf/route.ts
      ai/generate/route.ts
      ai/chat/route.ts
      ai/explain/route.ts
      ai/quota/route.ts
    globals.css            # dark Eraser-style tokens, canvas, node/group/edge styles
    layout.tsx             # Jost, TooltipProvider, Toaster top-right
  components/
    ui/                    # shadcn (all)
    editor/                # Canvas, ArchNode, GroupNode, Palette, TopBar,
                           # ChatPanel, DocumentPane, PropertiesPanel,
                           # ReviewPanel, TradeoffsPanel, EditorShell, SharePopover
    marketing/             # Hero drawing (daily-research-agent), TemplateList
    pdf/                   # react-pdf document components + title block
    icon.tsx               # the stroke-width wrapper
  db/
    index.ts               # drizzle client
    schema.ts
    auth-schema.ts         # generated by drizzle-kit pull, do not edit
  lib/
    graph/                 # schema.ts, catalog.ts, flow-adapter.ts, layout.ts, hash.ts, factory.ts
    rules/                 # index.ts, R001.ts ... R013.ts, *.test.ts
    templates/             # classic-web-app, rag-chatbot, agent-with-tools,
                           # vllm-on-kubernetes, daily-research-agent, helpers, index
    ai/                    # provider.ts, prompts.ts, generate.ts, explain.ts, quota.ts
    auth/                  # server.ts, client.ts
  stores/graph-store.ts
proxy.ts
drizzle.config.ts
DECISIONS.md
```

### Extension points (do not implement now)

- `src/lib/rules/` accepts new rule files with only a registration line in `index.ts`.
- `NodeProps` is additive: capacity fields (`qps`, `storageGb`, `monthlyCost`) arrive in 0.0.2.
- `src/lib/ai/` gets new prompts for simulation and scaffold later.
- `src/lib/graph/` gains `importers/` (Kubernetes YAML) in 0.1.0.
- Chat messages could later be persisted in a `design_messages` table without changing the graph schema.

---

## 16. Environment variables

```
DATABASE_URL=
NEON_AUTH_BASE_URL=
NEON_AUTH_COOKIE_SECRET=      # at least 32 characters: openssl rand -base64 32
LLM_BASE_URL=
LLM_API_KEY=
LLM_MODEL=
AI_DAILY_LIMIT=30
NEXT_PUBLIC_APP_URL=
```

Provide `.env.example` with these keys and no values. `src/lib/auth/server.ts` reads `NEON_AUTH_BASE_URL` first and falls back to `AUTH_URL`.

---

## 17. Build order (follow in sequence; commit after each step)

1. **Scaffold:** Next.js (TypeScript, Tailwind, App Router, ESLint), shadcn init and `add --all`, Drizzle and Neon, Managed Better Auth, Sonner top-right, `TooltipProvider`.
2. **Design system:** dark Eraser-style tokens in `globals.css` mapped to shadcn variables, Jost via `next/font`, type scale utilities, `Icon` wrapper, restyled Button, Badge, Tooltip, Sonner, Input, Select.
3. **Graph core:** schema with nested groups/colours/document, catalog with 22 kinds and container groups, flow-adapter with nested relative positions, recursive dagre layout, graph hash helper, Zustand store with undo/redo/document.
4. **Canvas:** React Flow dark canvas with dot grid, ArchNode cards/cylinder DB, nested GroupNode, floating toolbar, palette popover, insert menu, edge creation, delete, snap-to-grid, auto-layout, context menu, `Cmd/Ctrl+K`, copy link.
5. **AI generation + chat:** provider, prompts (create and edit), strict LLM schema, post-processing, `/api/ai/chat`, `/api/ai/quota`, `ChatPanel` with messages, examples, credits and composer.
6. **Document and view modes:** `Graph.document`, `DocumentPane`, `Document | Both | Canvas` top-bar switch.
7. **Properties panel:** per-kind forms including colour for nodes/containers, and edge form.
8. **Persistence:** schema push, auth tables pull, server actions, dashboard, `/design/new` and `/design/[id]`, autosave, guest draft, version snapshots.
9. **Rules engine:** R001-R013 with unit tests; Review tab with click-to-highlight and streamed explanation.
10. **Templates:** 5 templates including `daily-research-agent`, `/templates`, `?template=` loading, nested layout tests.
11. **Landing and dashboard:** dark landing hero with the live `daily-research-agent` drawing, hairline column rules, ruled template list; dark dashboard.
12. **Sharing and PDF:** `isPublic`, `/d/[id]` viewer, Open Graph metadata, light printable PDF with diagram title block.
13. **Polish:** empty states and copy per 3.8, skeletons, keyboard shortcuts, responsive behaviour and narrow-screen notice, `prefers-reduced-motion`, error boundaries.

---

## 18. Acceptance criteria

Functional:
- A guest can open `/design/new`, drag at least 5 component types, connect them, edit properties, undo and redo, and see review findings. A refresh restores the draft including the document.
- AI chat with "Build a research application on Next.js with an agent loop searching Serper and Tavily, scraping, analysing, creating a draft, emailing via Resend at 7am, Neon Postgres via Drizzle" returns a valid graph with nested containers or clear groupings, coloured nodes, labelled edges and a title; the title is applied and the canvas fits the result. Follow-up edits keep untouched elements and are undoable.
- Every rule has passing and failing unit tests and `pnpm test` passes.
- Clicking a finding highlights the right nodes.
- Loading each of the 5 templates produces a valid graph with at least 2 findings; nested containers stay inside parents after auto-layout.
- Streaming explanations appear progressively; the findings list still works when the LLM fails.
- The public link opens read-only for signed-out users; a private design returns 404 to others; Copy link works.
- The PDF downloads with cover, diagram with title block, both tables and review, and the diagram is legible on one landscape page for graphs up to 30 nodes.
- Toasts appear top-right; every icon-only button has a tooltip.
- `pnpm build` and `pnpm lint` pass; strict TypeScript with no `any` in `lib/graph` and `lib/rules`.

Design:
- Editor uses the dark Eraser-style surface tokens, dot-grid canvas, floating vertical toolbar, `Document | Both | Canvas` top-bar toggle and docked right AI Chat panel with credits bar and composer.
- Nodes are coloured by role with lucide icons; database nodes render as cylinders; containers are rounded translucent panels with labels and support nesting.
- Only Jost is loaded; no all-caps product labels, no monospace labels, no gradients, no banned icons (section 3.5).
- All node/group positions snap to the 16px grid; nested layout is deterministic and grid-aligned.
- Visible focus ring on every interactive element; AA contrast; reduced motion disables the edge-draw and layout glide.
- The page looks intentional at 360px, 768px and 1440px; below 1024px the canvas is read-only with Sheet panels and a notice.

---

## 19. Conventions

- Strict TypeScript. Validate every external input (action payloads, API bodies, LLM output, `localStorage`) with Zod before use.
- Server Components by default; client components only for the editor and interactive UI.
- Rules, graph logic and layout are **pure functions** so a CLI or API can reuse them later.
- Database access only in server code (actions, route handlers, Server Components).
- Accessible UI: keyboard-focusable palette items, panels and chat composer; `aria-label` on icon buttons.
- Keep `DECISIONS.md` for any assumption made during the build.
- Small, reviewable commits following the build order.

---

## 20. Roadmap (context only)

| Version | Focus |
|---|---|
| 0.0.2 | Capacity estimation (deterministic math plus AI explanation), scale-tier comparison view |
| 0.0.3 | Failure and load simulation (graph traversal plus narrated blast radius), scaffold export (docker-compose, Blueprint.md) |
| 0.1.0 | Import from static Kubernetes manifests; Python service (FastAPI) for RAG over architecture material |
| Later | Drift detection with live infrastructure, Helm generation, local models via LiteLLM and vLLM, real-time collaboration, persisted chat history |
