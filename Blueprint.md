# Blueprint: Schematics v0.0.1

> **Schematics** is an AI-assisted system design canvas for learning, sharing and critiquing software architectures, with a specialty in LLM and agentic infrastructure.

This document is the source of truth for a coding agent. Build exactly what is in **Scope (0.0.1)**. Do not build anything in **Out of scope**. Where a decision is not specified, choose the simplest option and record it in `DECISIONS.md`. Where the design system (section 3) and any default library styling disagree, the design system wins.

---

## 1. Product summary

A developer draws a system architecture on a canvas using a palette of typed components (Client, Reverse Proxy, Backend, Database, Cache, Queue, Vector DB, LLM Gateway and so on), then gets help:

- **Generate** a starting architecture from a plain-English prompt and a scale tier.
- **Review** the design: deterministic rules find problems (single points of failure, missing cache, no auth boundary, no observability) and an LLM explains the findings and trade-offs.
- **Explain** any selected component's trade-offs and alternatives at the chosen scale.
- **Export** the design as a clean PDF.
- **Share** a design by public read-only link.

Goals: a personal learning tool that other developers can use and give feedback on, and a foundation that grows into a larger product. **Not** a paid product. No billing, no plans.

### Core principle

**The canvas is a typed graph, not freehand drawing.** Every node has a `kind` and structured `props`; every edge has a protocol and a sync/async flag. Every feature (review, AI generation, PDF, later capacity estimation and simulation) operates on this graph JSON. The diagram is a view of the graph.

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
| Icons | Lucide React (restricted set, thin stroke, see section 3.5) |

### Additions required for this app

| Purpose | Library |
|---|---|
| Canvas | `@xyflow/react` (React Flow v12) |
| Auto-layout | `@dagrejs/dagre` |
| Editor state | `zustand` (React Flow's recommended store pattern; holds graph, selection, undo/redo) |
| Forms | `react-hook-form` (already required by shadcn's Form component) |
| LLM calls + streaming | Vercel AI SDK (`ai`, `@ai-sdk/openai`) |
| PDF export | `@react-pdf/renderer` (server-side) |
| Fonts | `Jost` via `next/font/google` for the web; `@fontsource/jost` WOFF files for the PDF |
| Tests | Vitest |

### Deliberately not used

Prisma, NextAuth, TanStack Query, Framer Motion, Resend, Cloudinary, Vercel Cron. Reads happen in Server Components, writes in Server Actions, and the revalidation uses `revalidatePath` / `router.refresh()`. The one entrance animation in section 3.7 is plain CSS.

### shadcn usage

Install everything with `--all`, then use components where they fit; do not force-fit the rest. Required usages:

| Component | Used for |
|---|---|
| `Tooltip` | Every icon-only button, every palette item (shows kind description), every toolbar action (shows the shortcut with `Kbd`). One `TooltipProvider` in the root layout. |
| `Badge` | Scale tier, severity (critical / warning / info), replica count on nodes (`×2`), public / private status, node kind in the properties panel |
| `Sonner` | All feedback toasts, `<Toaster position="top-right" />` in the root layout |
| `Tabs` | Right panel: Properties, Review, Trade-offs |
| `Resizable` | Palette, canvas and right panel widths |
| `Command` | "Add component" search on `Cmd/Ctrl+K` |
| `ContextMenu` | Right-click on node, edge or empty canvas |
| `Dialog` / `AlertDialog` | Replace-design confirmation (Dialog); delete design (AlertDialog) |
| `Sheet` | Palette and panels on narrow screens |
| `Accordion` | Review findings grouped by severity |
| `Select`, `Switch`, `Input`, `Textarea`, `Form`, `Label` | Properties forms, tier select, async toggle, share toggle |
| `Table` | Dashboard list |
| `Skeleton` | Loading states |
| `ScrollArea`, `Separator`, `DropdownMenu`, `Popover`, `Kbd` | Chrome |

---

## 3. Design system

Design direction (from the client): **thin elegant fonts, generous white space, close attention to grid lines, mature icons and design elements, nothing that reads as generated or templated.**

### 3.1 Subject and concept

Subject: software architecture drawings. Audience: developers learning or reviewing system design. Primary job: help someone draw a system and understand what is weak about it.

Concept: **the drafting sheet.** Schematics looks like a precisely ruled engineering drawing: a white sheet, hairline rules, a measured grid, and a **title block** in the corner of the canvas that carries real information (design title, scale tier, revision number, date). The title block and the sheet frame are the one memorable element. Everything else stays quiet.

### 3.2 Colour tokens

Define as CSS variables in `globals.css` and map them to shadcn's semantic tokens (`--background`, `--foreground`, `--border`, `--primary`, `--muted-foreground`, `--destructive`, and so on). Light theme only in 0.0.1.

| Token | Hex | Role |
|---|---|---|
| `--sheet` | `#FFFFFF` | Page and canvas background |
| `--ink` | `#1C2430` | Primary text, node borders on hover, edges |
| `--graphite` | `#55606E` | Secondary text (contrast above 6:1 on white) |
| `--rule` | `#E3E7EC` | Hairlines, minor grid, dividers, input borders |
| `--rule-strong` | `#C5CCD5` | Major grid, sheet frame, node borders, group boundaries |
| `--draft` | `#0E5A6B` | The single accent: selection, focus ring, primary button, links |
| `--alert` | `#B42318` | Critical findings only |
| `--caution` | `#9A5B00` | Warning findings only |

Rules: no gradients, no tinted washes as decoration, no drop shadows on content (popovers may use `0 1px 2px rgba(28,36,48,0.06)`). Depth comes from 1px rules. Nodes are **not** colour-coded by category; icons and labels distinguish them.

### 3.3 Typography

One family: **Jost** (variable, weights 200-500). Thin and geometric, with a quiet elegance. Do not use Inter, Geist, system-ui stacks or a serif as the display face.

| Role | Size / line | Weight | Notes |
|---|---|---|---|
| Display (landing hero only) | 56 / 60 | 200 | tracking -0.02em |
| H1 | 36 / 44 | 200 | tracking -0.015em |
| H2 | 24 / 32 | 300 | |
| H3 | 18 / 28 | 400 | |
| Body | 15 / 24 | 300 | line length under 72ch |
| UI small (panels, tables, node labels) | 13 / 20 | 400 | thin weights lose legibility at small sizes, so use 400 here |
| Caption | 12 / 16 | 400 | color `--graphite` |

Rules:
- Sentence case everywhere. **No all-caps labels, no tracked-out eyebrows above headings.**
- No single-word accent in headlines (no one italic or coloured word).
- No monospace face for small labels. Technology names (vLLM, Redis) are set in Jost like all other text.
- Headlines are set whole, in one colour (`--ink`).

### 3.4 Grid and layout

The grid is a first-class element, not a background texture.

- **Base unit 8px.** All spacing, sizes and line heights are multiples of 8 (4 for hairline offsets).
- **Page grid:** 12 columns, 24px gutters, max content width 1200px, 40px outer margin on desktop.
- **Visible hairlines:** on the landing page, 1px `--rule` vertical lines run the full page height at the 12-column boundaries (CSS only, behind content). Content aligns to those lines. On the dashboard, rows and sections are separated by 1px `--rule` horizontal lines instead of cards.
- **No card grids.** Do not chop content into identical rounded cards. Lists use ruled rows; panels use full-height columns separated by 1px rules.
- **Radius:** `2px` on controls, nodes and badges; `0` on panels and dividers. One system, applied by role.
- **Canvas grid (React Flow):** two stacked `<Background>` layers: `id="minor"` variant `lines`, gap 16, line width 1, colour `--rule`; and `id="major"` variant `lines`, gap 80, line width 1, colour `--rule-strong` at 60% opacity. `snapToGrid` with `[16, 16]`. All node sizes are multiples of 16 (default node 176 x 64). Group padding is 32.
- **Sheet frame:** the canvas viewport has a 1px `--rule-strong` inner frame inset 16px from the edges, and the **title block** sits in the bottom-right corner on top of the frame (see 3.6).

#### Landing page wireframe

```
| Schematics                                   Templates   Sign in |
|----|----|----|----|----|----|----|----|----|----|----|----|-----|
|                                                                  |
| Draw the system.                  +----------------------------+ |
| Find what breaks.                 |  (live drawing sheet: the   | |
|                                   |   RAG template rendered     | |
| Schematics is a canvas for        |   with real node components)| |
| software architecture. Place      |                +-----------+ |
| components, connect them, and     |                | title     | |
| review single points of failure,  |                | block     | |
| missing caches and open           +----------------+-----------+ |
| boundaries.                                                       |
|                                                                   |
| [Open the board]   Browse templates                               |
|------------------------------------------------------------------|
| Templates                                                         |
| Classic web app        Backend, cache, queue, workers     10k    |
| RAG chatbot            Retrieval with a vector store      10k    |
| Agent with tools       Orchestrator and tool services     10k    |
| vLLM on Kubernetes     GPU inference behind a gateway     1m     |
```

- **Hero:** left-aligned text in columns 1-5, the live drawing in columns 6-12. The drawing is the real read-only editor component showing the `rag-chatbot` template, not an illustration. Its edges draw in once on load (see 3.7).
- **Template list:** ruled rows (name, one-line description, tier `Badge`), not cards. Each row opens the template in the editor.
- Left-aligned throughout. No centered hero. No logo wall, no stats row, no testimonials.

#### Editor wireframe

```
| Schematics   Untitled design   [10k v]    Save  Share  Export   Generate |
|--------+------------------------------------------+--------------------|
| Search | .  .  .  .  .  .  .  .  .  .  .  .  .  . | Properties | Review |
|        | (16px minor / 80px major grid lines)      | Trade-offs         |
| Edge   |                                          |                    |
|  Client|       [Client]----->[Proxy]----->[API]   | Label              |
|  CDN   |                                |        | Replicas           |
| Compute|                              [Database] |                    |
|  ...   |                         +--------------+ |                    |
|        |                         | Title block  | |                    |
|        |                         +--------------+ |                    |
```

Columns resize via `Resizable`. Palette width 240, right panel width 320, both min 200 / max 400.

### 3.5 Icons

Use **Lucide React** at `size={16}` and **`strokeWidth={1.25}`** in chrome (matching Jost's thin weight), `size={18}` in nodes. Set globally via a small `<Icon />` wrapper so stroke width cannot drift.

**Never use** icons that read as "AI product" decoration: `Sparkles`, `Wand`, `WandSparkles`, `Stars`, `Bot`, `Brain`, `BrainCircuit`, `Zap` (as an AI or magic signifier), `Rocket`, `Lightbulb`. AI actions are plain text buttons ("Generate", "Explain"), with no icon.

Allowed set (verify each name exists in the installed `lucide-react` version, and swap for the closest plain equivalent if not):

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
| Chrome | `Plus`, `Minus`, `Search`, `Undo2`, `Redo2`, `LayoutGrid` (auto-layout), `Download`, `Link`, `Trash2`, `Copy`, `ChevronRight`, `X`, `Check`, `Info`, `TriangleAlert`, `CircleAlert` |

### 3.6 Core components

**ArchNode (one shared component).** 176 x 64, white fill, 1px `--rule-strong` border, 2px radius. Left: 18px icon in `--ink`. Right: label (13px / 400, `--ink`) over kind name (12px / 400, `--graphite`). Replica count shown as an outline `Badge` (`×2`) at top-right, only when replicas is greater than 1. Selected: border `--draft`, plus a 1px `--draft` outline offset 2px. Finding highlight: 1px outline offset 2px in `--alert` (critical) or `--caution` (warning). No shadows, no fills by category.

**Handles.** 8px hollow squares (1px `--ink` border, white fill), visible on hover and while connecting. Not circles with glow.

**Edges.** 1px `--ink` at 70% opacity, small closed arrowheads, step or smoothstep routing. Async edges: `4 4` dash. Selected edge: `--draft`. Label in 12px / 400 on a white background pill with no border.

**Groups.** 1px dashed `--rule-strong` boundary, 0 radius, label in 12px / 400 `--graphite` in the top-left corner on a white tab that interrupts the line.

**Title block.** Bottom-right of the canvas, 320 x 96, 1px `--rule-strong` border, divided into cells by 1px `--rule` lines like a drawing title block. Cells: design title (H3), scale tier, revision (`Rev` and the version count), date last saved, author. Updates live. It is also drawn in the PDF diagram page. This is the memorable element of the product; keep everything around it plain.

**Buttons.** Primary: `--draft` fill, white text, 2px radius, 13px / 400, sentence case, no trailing arrow. Secondary: 1px `--rule-strong` border, `--ink` text. Ghost for toolbar. Height 32 (compact) or 40 (default).

**Sonner.** Top-right. White background, 1px `--rule-strong` border, 2px radius, 13px text, no shadow, no coloured fills. Status is carried by the text; use `--alert` text only for errors.

**Focus.** Every interactive element has a visible 1px `--draft` ring with a 2px offset. Never remove outlines.

### 3.7 Motion

- **One orchestrated moment:** on first load of the landing page, the hero drawing's edges draw in (stroke-dashoffset, 900ms, ease-out, once). Nothing else animates on load.
- No fade-and-slide on sections, no hover transitions on rows or cards.
- Motion that answers an action is fine: auto-layout glides nodes to new positions (300ms), panels resize, toasts enter.
- Respect `prefers-reduced-motion`: disable the edge draw and the layout glide.

### 3.8 Voice and copy

- Sentence case, plain verbs, active voice. A button names exactly what it does: "Save", "Export PDF", "Generate", "Replace design". The matching toast uses the same word: "Saved", "Exported", "Replaced".
- Name things by what users understand: "Review" (not "Critique engine"), "Trade-offs", "Components", "Connections".
- Errors say what happened and how to fix it, with no apology: "Couldn't save. You're offline. Changes stay in this browser until you reconnect."
- Empty states are invitations: dashboard with no designs shows "No designs yet." with a primary "Open the board" button. Empty Review panel: "No problems found for the 10k tier. Add components or raise the tier to check further."
- Never write "Powered by AI", "magic", "supercharge", "unlock" or similar.

### 3.9 Quality floor

Responsive from 360px up (the editor is desktop-first: below 1024px show the canvas read-only with the palette and panels in `Sheet`s and a notice "Editing works best on a larger screen."), visible keyboard focus, `prefers-reduced-motion` respected, all text at WCAG AA contrast or better, every icon-only control has an `aria-label` and a `Tooltip`.

### 3.10 Design review (record, do not remove)

First plan: white sheet, Jost, blue accent, drafting grid. Reviewed against the brief and revised:

- A saturated product blue is the default accent for developer tools, so it was replaced with the deeper drafting teal `--draft`.
- A grid background alone is common in diagram tools, so the distinctive element became the **title block and sheet frame**, which carry real revision data.
- Category colour-coding on nodes looked busy and generic, so nodes are monochrome and differ by icon and label.
- Card grids for templates were replaced with ruled rows.
- The "revision" cell is the only numbered element and is justified because versions really are a sequence.

---

## 4. Scope (0.0.1)

### In scope

1. **Auth:** Managed Better Auth from Neon. Email and password; GitHub too if enabled in the Neon console. Guests can use the canvas and review locally; saving, sharing and AI require sign-in.
2. **Canvas editor:** drag components from a palette, connect them, edit properties, group into boundaries, auto-layout, undo/redo, zoom, pan, minimap, context menu, `Cmd/Ctrl+K` add-component search.
3. **Typed node catalog:** 17 node kinds (section 7).
4. **Scale tier:** `prototype`, `10k`, `1m`, `100m`. Affects rule severity and AI output; no capacity math yet.
5. **Rules engine:** 13 deterministic rules (section 10) plus an LLM explanation of the findings.
6. **AI generate:** prompt and tier produce a validated graph that is auto-laid-out onto the canvas.
7. **AI trade-off explanation:** per selected node, streamed.
8. **Templates:** 4 starter architectures (section 11).
9. **Save / load / versions:** designs persisted in Postgres with snapshots (the revision number in the title block).
10. **Public share link:** read-only viewer at `/d/[id]`.
11. **PDF export:** server-generated PDF (section 12).
12. **Guest draft:** unsaved guest work persisted to `localStorage`.

### Out of scope (do not build)

- Capacity estimation, QPS and cost math (planned 0.0.2)
- Failure and load simulation (planned 0.0.3)
- Scaffold export: docker-compose, Helm, repo skeleton, generated Blueprint.md (planned 0.0.3)
- Import from Kubernetes manifests or repos, drift detection (planned 0.1.0+)
- Real-time collaboration, freehand sketching, free text annotations, custom node types
- Billing, plans, teams, email, file uploads, cron jobs, dark mode

Leave clean extension points (section 15) so these can be added later without refactors.

---

## 5. Graph schema (the contract)

All graph data conforms to this Zod schema. It is stored as JSON in Postgres, sent to the LLM, and used by the rules engine and the PDF. Put it in `src/lib/graph/schema.ts`. **Always include `schemaVersion`.**

```ts
import { z } from "zod";

export const SCHEMA_VERSION = 1 as const;

export const NODE_KINDS = [
  "client",
  "cdn",
  "load-balancer",
  "reverse-proxy",
  "api-gateway",
  "backend",
  "auth-service",
  "database",
  "cache",
  "queue",
  "worker",
  "object-storage",
  "vector-db",
  "llm-gateway",
  "inference-server",
  "monitoring",
  "external-service",
] as const;
export const NodeKind = z.enum(NODE_KINDS);

export const ScaleTier = z.enum(["prototype", "10k", "1m", "100m"]);

export const NodeProps = z
  .object({
    replicas: z.number().int().min(1).default(1),
    region: z.string().optional(),
    technology: z.string().optional(), // "PostgreSQL", "Redis", "vLLM", "Traefik"
    stateful: z.boolean().optional(),
    authRequired: z.boolean().optional(), // backend, api-gateway
    rateLimited: z.boolean().optional(), // reverse-proxy, api-gateway, llm-gateway
    hasDeadLetterQueue: z.boolean().optional(), // queue
    maxQueueLength: z.number().int().positive().optional(), // queue
    backupEnabled: z.boolean().optional(), // database, vector-db, object-storage
    autoscaling: z.boolean().optional(), // backend, worker, inference-server
    gpu: z.string().optional(), // inference-server, e.g. "A100 80GB"
    notes: z.string().max(500).optional(),
  })
  .default({ replicas: 1 });

export const GraphNode = z.object({
  id: z.string(),
  kind: NodeKind,
  label: z.string().min(1).max(60),
  position: z.object({ x: z.number(), y: z.number() }),
  parentId: z.string().optional(), // id of a group this node sits inside
  props: NodeProps,
});

export const GraphGroup = z.object({
  id: z.string(),
  type: z.enum(["vpc", "kubernetes-cluster", "region", "public-zone", "private-zone"]),
  label: z.string().min(1).max(60),
  position: z.object({ x: z.number(), y: z.number() }),
  size: z.object({ width: z.number(), height: z.number() }),
});

export const GraphEdge = z.object({
  id: z.string(),
  source: z.string(),
  target: z.string(),
  protocol: z.enum(["https", "http", "grpc", "websocket", "sql", "tcp", "amqp", "kafka", "other"]).default("https"),
  async: z.boolean().default(false),
  label: z.string().max(60).optional(),
});

export const Graph = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  nodes: z.array(GraphNode),
  groups: z.array(GraphGroup).default([]),
  edges: z.array(GraphEdge),
});
export type Graph = z.infer<typeof Graph>;
```

### AI generation schema

For LLM output, derive `GeneratedGraph` **without positions and sizes**: nodes have `id`, `kind`, `label`, `props`, optional `parentId`; groups have `id`, `type`, `label`. After the LLM returns, run dagre auto-layout to assign positions and group sizes. **Never ask the LLM for coordinates.**

---

## 6. Data model (Drizzle on Neon)

### Setup

- Driver: `drizzle-orm/neon-http` with `@neondatabase/serverless`. For writes that must be atomic (update design and insert version), use `db.batch([...])`, because the HTTP driver has no interactive transactions.
- Managed Better Auth stores its tables in the `neon_auth` schema. **Do not hand-write or migrate them.** Run `drizzle-kit pull` once to introspect them into `src/db/auth-schema.ts` (generated, committed, never edited), so app tables can reference the user table with a typed relation.
- In `drizzle.config.ts` set `schemaFilter: ["public"]` and `schema: "./src/db/schema.ts"` so `drizzle-kit push/generate` never touches `neon_auth`. Load env with `@next/env`'s `loadEnvConfig`, because drizzle-kit does not read `.env.local` by itself.
- Follow the current Neon guide "Getting started with Managed Better Auth and Next.js" (neon.com/docs/auth/quick-start/nextjs-api-only) for the exact package name (`@neon/auth`), `createNeonAuth` options and `NEON_AUTH_*` variables, since the SDK is evolving. Record any difference in `DECISIONS.md`.

### App tables (`src/db/schema.ts`)

```ts
import { pgTable, uuid, text, jsonb, boolean, integer, timestamp, index, uniqueIndex } from "drizzle-orm/pg-core";

// ownerId must match the type of the introspected neon_auth user id column (expected uuid).
export const designs = pgTable(
  "designs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: uuid("owner_id").notNull(),
    title: text("title").notNull(),
    description: text("description"),
    scaleTier: text("scale_tier").notNull().default("prototype"), // prototype | 10k | 1m | 100m
    graph: jsonb("graph").notNull(), // validated with the Graph Zod schema on every write
    schemaVersion: integer("schema_version").notNull().default(1),
    isPublic: boolean("is_public").notNull().default(false),
    revision: integer("revision").notNull().default(0), // increments on each saved version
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

Create a version snapshot on explicit "Save version" and automatically every 20th autosave; increment `designs.revision` with each snapshot. Keep the latest 30 versions per design. The title block shows `revision`.

---

## 7. Node catalog

Define in `src/lib/graph/catalog.ts` as one typed constant. The palette, node renderer, default props, tooltips and rules all read from it. Icons come from section 3.5.

| kind | Label | Category | Default props |
|---|---|---|---|
| `client` | Client | Edge | replicas 1 |
| `cdn` | CDN | Edge | replicas 1 |
| `load-balancer` | Load balancer | Edge | replicas 2 |
| `reverse-proxy` | Reverse proxy | Edge | replicas 1, rateLimited false |
| `api-gateway` | API gateway | Edge | replicas 1, authRequired false, rateLimited false |
| `backend` | Backend service | Compute | replicas 1, authRequired false |
| `auth-service` | Auth service | Compute | replicas 1 |
| `worker` | Worker | Compute | replicas 1 |
| `database` | Database | Data | replicas 1, stateful true, backupEnabled false |
| `cache` | Cache | Data | replicas 1, stateful true, technology "Redis" |
| `queue` | Queue or broker | Data | replicas 1, stateful true |
| `object-storage` | Object storage | Data | replicas 1, stateful true |
| `vector-db` | Vector database | AI infrastructure | replicas 1, stateful true, backupEnabled false |
| `llm-gateway` | LLM gateway | AI infrastructure | replicas 1, rateLimited false, technology "LiteLLM" |
| `inference-server` | Inference server | AI infrastructure | replicas 1, autoscaling false, technology "vLLM" |
| `monitoring` | Monitoring | Operations | replicas 1 |
| `external-service` | External service | External | replicas 1 |

Each entry also has a one-sentence `description` shown in the palette `Tooltip`. Palette categories are section headers (sentence case, 12px `--graphite`), not coloured.

---

## 8. Pages and routes

| Route | Access | Purpose |
|---|---|---|
| `/` | public | Landing (section 3.4) |
| `/sign-in`, `/sign-up` | public | Custom forms built with the Neon auth SDK methods, styled per section 3 (do not use the pre-built auth UI) |
| `/templates` | public | The 4 templates; opening one loads it in the editor |
| `/design/new` | public | Editor with an empty graph, or a template via `?template=slug` |
| `/design/[id]` | owner | Editor for a saved design |
| `/d/[id]` | public if `isPublic` | Read-only viewer with review and PDF button |
| `/dashboard` | signed-in | Ruled table of the user's designs; create, duplicate, delete |

### Mutations and endpoints

- **Server Actions** (`src/app/actions/designs.ts`): `createDesign`, `updateDesign` (graph, title, tier), `saveVersion`, `togglePublic`, `duplicateDesign`, `deleteDesign`. Each validates with Zod, resolves the session with the Neon auth server instance, checks ownership, then `revalidatePath`.
- **Route Handlers** (streaming and binary only):

| Route | Method | Purpose |
|---|---|---|
| `/api/auth/[...path]` | GET, POST | Neon auth handler (`auth.handler()`) |
| `/api/designs/[id]/pdf` | GET | Returns `application/pdf` |
| `/api/ai/generate` | POST | Prompt and tier produce a validated graph |
| `/api/ai/explain` | POST | Streams the review explanation or node trade-offs |

- **Route protection:** `proxy.ts` (Next.js 16 replacement for `middleware.ts`; name it `middleware.ts` only on an older Next version) uses the Neon auth middleware with `loginUrl: "/sign-in"` and a matcher for `/dashboard` and `/design/:id*` (excluding `/design/new`).

---

## 9. Editor behaviour

### Layout

- **Top bar:** product name, editable design title, scale tier `Select`, then actions: Save, Share (public switch and copy link), Export PDF, Auto-layout (icon with `Tooltip`), Generate.
- **Left panel (palette):** search input, components grouped by category. Drag onto the canvas, or click to add at the viewport centre.
- **Centre:** React Flow canvas with the two grid layers (3.4), `Controls` and `MiniMap` restyled to the design system, and the **title block**.
- **Right panel (`Tabs`):** Properties, Review, Trade-offs.

### Canvas rules

- Drag from a node handle to another node to create an edge. Reject self-loops and duplicate edges (same source, target and protocol), with a toast explaining why.
- Selecting an edge opens protocol, async switch and label in Properties.
- Selecting a node opens a **form** (React Hook Form with the Zod resolver) generated from the catalog and `NodeProps`, showing only fields relevant to that `kind`.
- Groups are React Flow parent nodes. Dropping a node inside a group sets `parentId`; moving the group moves its children.
- Delete or Backspace removes the selection. `Cmd/Ctrl+Z` and `Cmd/Ctrl+Shift+Z` undo and redo (history capped at 50 snapshots). `Cmd/Ctrl+S` saves. `Cmd/Ctrl+K` opens add-component search.
- Autosave for signed-in users is debounced at 2 seconds. Guests autosave to `localStorage` under `schematics:draft`.
- Auto-layout runs dagre (left to right), respects groups, snaps to the 16px grid, then glides nodes to the new positions.
- Right-click opens a `ContextMenu` (node: duplicate, delete, explain trade-offs; canvas: add component, auto-layout).
- Viewer mode (`/d/[id]`): `nodesDraggable=false`, `nodesConnectable=false`, `elementsSelectable=true`.

### State

- Zustand store `useGraphStore`: `graph`, `selection`, `scaleTier`, `dirty`, `past`, `future`, and actions (`addNode`, `updateNode`, `connect`, `removeSelection`, `applyLayout`, `setGraph`, `undo`, `redo`).
- One adapter file (`src/lib/graph/flow-adapter.ts`) converts between the `Graph` schema and React Flow nodes and edges. The stored schema is the source of truth, not React Flow's internal types.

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
| R001 | Stateful single point of failure | Node with `stateful` true (or kind database, cache, queue, vector-db) and `replicas < 2` | critical at `1m` and `100m`, warning at `10k`, info at `prototype` |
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

### Wiring

- `runRules(graph, tier): Finding[]` runs all rules and sorts by severity, then rule id.
- The Review tab groups findings by severity in an `Accordion`, each with a severity `Badge`. Clicking a finding **selects and highlights** its `nodeIds` on the canvas.
- Vitest: at least one passing and one failing graph fixture per rule.

### LLM explanation (`/api/ai/explain`, mode `review`)

Input: graph, tier and findings. The LLM must **not** invent findings. Prompt it to:

1. Summarise the overall design quality for the tier in 3-4 sentences.
2. For each finding: explain the trade-off of fixing it (cost, complexity, operations) and when it is acceptable to leave at this tier.
3. Suggest at most 3 prioritised next steps.

Stream markdown into the Review tab under the findings list. Findings are always visible even if the AI call fails.

---

## 11. Templates

Store in `src/lib/templates/*.ts` as typed `Graph` objects with positions on the 16px grid, plus metadata `{ slug, title, description, tier }`:

1. **`classic-web-app`:** Client, CDN, Load balancer, Backend (2 replicas), Auth service, Database, Cache, Queue, Worker, Monitoring.
2. **`rag-chatbot`:** Client, API gateway, Backend, LLM gateway (LiteLLM), Inference server (vLLM), Vector database (Chroma), Object storage (documents), Queue and Worker (ingestion), Monitoring. This is also the landing hero drawing.
3. **`agent-with-tools`:** Client, Backend (orchestrator), LLM gateway, External service (LLM provider), several Backend tool services (search, code runner, database query), Queue, Database (conversation memory), Monitoring.
4. **`vllm-on-kubernetes`:** Client, Reverse proxy (Traefik), LLM gateway (LiteLLM), Inference server (vLLM, GPU, 2 replicas, autoscaling), Object storage (model weights), Monitoring (Prometheus), all inside a `kubernetes-cluster` group.

Each template must validate against the schema and, when loaded, produce a realistic set of findings (leave backups off, leave one stateful node at 1 replica) so review has something to show.

---

## 12. PDF export

Route: `GET /api/designs/[id]/pdf`. `@react-pdf/renderer` on the Node runtime (not Edge). Allowed for the owner, or anyone if `isPublic`.

Register Jost for the PDF with `Font.register` using static WOFF files from `@fontsource/jost` (weights 300 and 400; react-pdf does not read variable fonts or WOFF2). Page: A4 landscape, 1px `--rule-strong` sheet frame inset 24pt, same palette and sentence-case rules as the app.

### Contents

1. **Cover:** title, description, scale tier, date, "Made with Schematics". Typography as in 3.3, left-aligned, lots of white space.
2. **Diagram page:** draw the graph with react-pdf `Svg`, `Rect`, `Line`, `Text` primitives from node positions, scaled to fit. Monochrome nodes with the kind name, dashed group boundaries, arrowheads, dashed async edges, and the **title block** in the bottom-right corner. No headless browser and no screenshots.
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
  baseURL: process.env.LLM_BASE_URL, // e.g. https://openrouter.ai/api/v1
  apiKey: process.env.LLM_API_KEY,
});
export const getModel = () => provider(process.env.LLM_MODEL!);
```

### Generate (`/api/ai/generate`)

- Input: `{ prompt: string (max 1500 chars), tier: ScaleTier }`.
- Use `generateObject` with the `GeneratedGraph` Zod schema.
- The system prompt lists the allowed node kinds with meanings; requires components realistic for the tier (a `prototype` stays small; a `100m` design includes CDN, load balancing, replicas, caching, queues and monitoring); sets `props` such as `replicas` and `technology`; and forbids kinds outside the enum.
- Post-process: validate, drop edges that reference unknown ids, run dagre layout, return a full `Graph`. The client applies it as an **undoable** change and asks for confirmation if the canvas is non-empty (`Dialog`: "Replace the current design?" with Replace and Cancel).

### Explain (`/api/ai/explain`)

Two modes, both streaming markdown:

- `mode: "review"`, as in section 10.
- `mode: "node"` with a `nodeId`. Sections: **What it does here**, **Why this choice** (alternatives briefly compared, e.g. Redis and Memcached), **Trade-offs at this scale**, **What changes at the next tier**. About 350 words maximum.

### Guardrails

- Per-user daily quota (`AI_DAILY_LIMIT`, default 30) tracked in `ai_usage` with an upsert; return 429 with a plain message ("You've used today's 30 AI requests. The limit resets at midnight UTC."). Guests have no AI access in 0.0.1; the buttons open a sign-in prompt.
- Cap the graph sent to the LLM at 60 nodes and truncate long `notes`.
- Treat all user text (labels, notes, prompts) as data. Wrap it in clearly delimited blocks and never let it change system instructions.
- Abort LLM calls after 60 seconds with a toast that says what happened and how to retry.
- Never log API keys or full prompts in production.

---

## 14. Sharing

- `isPublic` is a `Switch` in the Share popover. When on, show the `/d/[id]` link with a copy button.
- Public pages must not expose owner email or name unless the owner added a display name.
- Add Open Graph metadata to `/d/[id]` (title, tier, description). Render an OG image only if time allows; otherwise skip.

---

## 15. Folder structure

```
src/
  app/
    (marketing)/page.tsx
    sign-in/page.tsx
    sign-up/page.tsx
    templates/page.tsx
    dashboard/page.tsx
    design/new/page.tsx
    design/[id]/page.tsx
    d/[id]/page.tsx
    actions/designs.ts
    api/
      auth/[...path]/route.ts
      designs/[id]/pdf/route.ts
      ai/generate/route.ts
      ai/explain/route.ts
    globals.css            # tokens from section 3
    layout.tsx             # Jost, TooltipProvider, Toaster top-right
  components/
    ui/                    # shadcn (all)
    editor/                # Canvas, ArchNode, GroupNode, TitleBlock, Palette,
                           # PropertiesPanel, ReviewPanel, TradeoffsPanel, TopBar
    marketing/             # Hero drawing, TemplateList
    pdf/                   # react-pdf document components
    icon.tsx               # the stroke-width wrapper
  db/
    index.ts               # drizzle client
    schema.ts
    auth-schema.ts         # generated by drizzle-kit pull, do not edit
  lib/
    graph/                 # schema.ts, catalog.ts, flow-adapter.ts, layout.ts, hash.ts
    rules/                 # index.ts, R001.ts ... R013.ts, *.test.ts
    templates/
    ai/                    # provider.ts, prompts.ts, generate.ts, explain.ts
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

Provide `.env.example` with these keys and no values.

---

## 17. Build order (follow in sequence; commit after each step)

1. **Scaffold:** `create-next-app@latest` (TypeScript, Tailwind, App Router, ESLint), shadcn init and `add --all`, Drizzle and Neon, Managed Better Auth, Sonner top-right, `TooltipProvider`.
2. **Design system:** tokens in `globals.css` mapped to shadcn variables, Jost via `next/font`, type scale utilities, `Icon` wrapper, restyled Button, Badge, Tooltip, Sonner, Input and Select to section 3.
3. **Graph core:** `schema.ts`, `catalog.ts`, `flow-adapter.ts`, `layout.ts` (dagre), graph hash helper, Zustand store with undo/redo.
4. **Canvas:** React Flow with both grid layers, `ArchNode`, `GroupNode`, `TitleBlock`, palette with drag-and-drop, edge creation, delete, snap-to-grid, minimap, auto-layout, context menu, `Cmd/Ctrl+K`.
5. **Properties panel:** per-kind forms for nodes and a form for edges.
6. **Persistence:** schema push, `drizzle-kit pull` for the auth tables, server actions, dashboard, `/design/new` and `/design/[id]`, autosave, guest draft, version snapshots and revision count.
7. **Rules engine:** R001-R013 with unit tests; Review tab with click-to-highlight.
8. **Templates:** 4 templates, `/templates`, `?template=` loading.
9. **Landing page:** hero with the live `rag-chatbot` drawing, hairline column rules, ruled template list.
10. **AI generate:** provider, prompt, `generateObject`, post-processing, replace dialog, quota.
11. **AI explain:** review and node modes, streaming into the panels.
12. **Sharing:** `isPublic`, `/d/[id]` viewer, Open Graph metadata.
13. **PDF export:** react-pdf document and route.
14. **Polish:** empty states and copy per 3.8, skeletons, keyboard shortcuts, responsive behaviour and the narrow-screen notice, `prefers-reduced-motion`, error boundaries.

---

## 18. Acceptance criteria

Functional:
- A guest can open `/design/new`, drag at least 5 component types, connect them, edit properties, undo and redo, and see review findings. A refresh restores the draft.
- A signed-in user can save, reopen, duplicate and delete designs from `/dashboard`; the title block revision increments on each saved version.
- Every rule has passing and failing unit tests and `pnpm test` passes.
- Clicking a finding highlights the right nodes.
- Loading each template produces a valid graph with at least 2 findings.
- "Generate" with "RAG chatbot for a law firm, 10k users" returns a valid graph that renders with no overlapping nodes.
- Streaming explanations appear progressively; the findings list still works when the LLM fails.
- The public link opens read-only for signed-out users; a private design returns 404 to others.
- The PDF downloads with cover, diagram with title block, both tables and review, and the diagram is legible on one landscape page for graphs up to 30 nodes.
- Toasts appear top-right; every icon-only button has a tooltip.
- `pnpm build` and `pnpm lint` pass; strict TypeScript with no `any` in `lib/graph` and `lib/rules`.

Design:
- Only Jost is loaded; no all-caps text, no monospace labels, no gradients, no category-coloured nodes, no banned icons (section 3.5).
- All spacing and node sizes are multiples of 8 (nodes of 16); the canvas shows the minor and major grid and nodes snap to it.
- The landing page shows hairline column rules aligned to the content grid and a left-aligned hero with the live drawing; the template list uses ruled rows, not cards.
- Visible focus ring on every interactive element; AA contrast; reduced motion disables the edge-draw and layout glide.
- The page looks intentional at 360px, 768px and 1440px.

---

## 19. Conventions

- Strict TypeScript. Validate every external input (action payloads, API bodies, LLM output, `localStorage`) with Zod before use.
- Server Components by default; client components only for the editor and interactive UI.
- Rules, graph logic and layout are **pure functions** so a CLI or API can reuse them later.
- Database access only in server code (actions, route handlers, Server Components).
- Accessible UI: keyboard-focusable palette items and panels, `aria-label` on icon buttons.
- Keep `DECISIONS.md` for any assumption made during the build.
- Small, reviewable commits following the build order.

---

## 20. Roadmap (context only)

| Version | Focus |
|---|---|
| 0.0.2 | Capacity estimation (deterministic math plus AI explanation), scale-tier comparison view |
| 0.0.3 | Failure and load simulation (graph traversal plus narrated blast radius), scaffold export (docker-compose, Blueprint.md) |
| 0.1.0 | Import from static Kubernetes manifests; Python service (FastAPI) for RAG over architecture material |
| Later | Drift detection with live infrastructure, Helm generation, local models via LiteLLM and vLLM, real-time collaboration |