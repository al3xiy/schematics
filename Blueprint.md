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
8. **Diagram Catalog and presets.** Eraser-style Diagram as Code presets (Flow Chart, Cloud Architecture, BPMN, Entity Relationship, Sequence, Freeform) and Diagram Catalog examples (data models, flows, architectures, sequences) that generate real diagrams on the canvas. The old starter-template feature is removed.

Goals: an Eraser-like personal architecture tool other developers can use and give feedback on, plus a foundation that grows into a larger product. **Not** a paid product. No billing, no plans.

### Core principle

**The canvas is a typed graph plus a freeform drawing layer.** Every architecture node has a `kind`, optional `color` and structured `props`; every group is a typed container that can nest via `parentId`; every edge has a protocol and a sync/async flag. Freehand shapes, connectors, text, icons, sections, comments, code, images and device frames live in `Graph.annotations`. Every feature (AI chat, review, PDF, later capacity estimation and simulation) operates on this graph JSON. The diagram is a view of the graph.

### Reference research: how Eraser works

Research current Eraser docs (`docs.eraser.io`) before changing the canvas or AI workflow. Key behaviours mirrored in this blueprint:

- **Canvas editor with a full-screen dark canvas**, a `Document | Both | Canvas` segmented control in the top bar, a floating left toolbar, and a right-hand AI chat panel.
- **AI chat** takes a natural-language prompt (often 3–4 sentences listing structural components, groupings and data/request flow), generates the diagram on the canvas, and accepts follow-up edits. AI-generated architecture diagrams are freeform diagrams by default.
- **Freeform diagrams** are stored as JSON elements: shapes with text/icon/color at x/y, icons, groups with titles, nested membership via `containerId`, dividers and relationships/connectors with labels, arrowheads, line styles (solid/dashed/dotted) and routing (elbow/straight/arc). The app models its architecture nodes/groups/edges as a typed graph plus a freeform `annotations` layer (shapes, lines, arrows, freehand, text, icons, sections, comments, code, images, device frames).
- **Insert menu** (`/` or the `+` button) includes AI Chat, Diagram as Code (submenu of Flow Chart, Cloud Architecture, BPMN, Entity Relationship, Sequence, Freeform), Diagram Catalog (Data Model, Flow Diagram, Architecture Diagram and Sequence Diagram examples), Shape, Icon, Device Frame, Figure, Code Block and Image; `Cmd/Ctrl+K` searches architecture components; palette drag-and-drop, property panel, context menu, comments annotations, copy link, export PDF.
- **Dashboard and custom styles.** The dashboard mirrors Eraser: left sidebar with Files, Custom Styles and Settings (no Models or AI Presets), All/Recents/Private Files tabs, search, quick action cards, file table and New File. Custom Styles lets users drop example diagrams, paste a link or start blank to generate an editable style, then apply it in the editor.
- **Drawing tools** mirror the Eraser toolbar: select (V), rectangle (R), ellipse (O), arrow (A), line (L), free draw (D), text (T), icon (I), figure/section (F), comment (C), plus shape variants and device frames.
- **AI usage** is recorded per user and shown in `/settings` alongside the configured model and reference free-tier provider limits. **Schematics enforces no app-side AI request limit**; prompts and graphs are not artificially capped. There is no paid plan or Upgrade flow.

### Eraser parity target and deliberate gaps

Implemented in the core workflow: dark canvas, floating toolbar with drawing tools, `Document | Both | Canvas`, nested containers, coloured typed node cards, cylinder databases, labelled/async edges, persistent AI chat with examples, usage display, prompt composer, iterative AI edits, freeform shapes/arrows/lines/free draw/text/icons/sections/comments/entity tables, insert menu with Diagram as Code presets, Diagram Catalog, free Lucide icon picker, document mode, Eraser-style dashboard with Custom Styles, share link to the artifact viewer and PDF export.

Deliberately out of scope for this version: real-time collaboration, billing and paid plans, Git sync, MCP/API server, live cloud data sources, drone/maps, image-to-diagram AI, and diagram types beyond architecture graphs (sequence, ERD, BPMN, wireframes).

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

Concept: **the dark drafting canvas beside an AI collaborator.** The canvas is a quiet near-black workspace with a plain background (no grid lines or dots). The one memorable element is the architecture itself: coloured node cards grouped inside labelled containers, connected with labelled arrows, plus freeform drawing annotations, with an AI chat panel docked to the right.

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
- **Page grid:** max content width 1200px, 40px outer margin on desktop, 12-column alignment on the landing page. **No visible vertical column rules or grid lines** on the landing page or canvas.
- **Canvas background:** plain dark `--canvas` with no grid lines or dots. No sheet frame or title block overlaid on the editor canvas.
- **Editor layout wireframe:**

```
| [logo] Schematics | Title [10k v] |  Document | Both | Canvas  |  Save Share [export] [chat] |
|----+------------------------------------------------------------+----------------------------|
| [+  |  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .   | AI Chat | Props | Review | |
| AI] |       [Next.js App (Frontend + Backend)             ]     | Title / AI Chat            |
| [↑] |        [Frontend]                 [Agent Loop]      ]     | [user prompt bubble]       |
| [⚙] |        [API Route] ---- [Search]---->[Serper API]  ]     | ● "Title" Created          |
| [▢] |                        [Scrape]     [Tavily API]    ]     |                            |
| [▦] |                        [Analyse]--->[Groq]          ]     | usage + Settings link      |
| [↶] |                        [Create Draft]               ]     | [composer textarea  ↑]     |
| [↷] |                        [Email Template]->[Resend]   ]     |                            |
|     |        [Postgres cylinder]                           ]     |                            |
|     |                                                    |     |                            |
|     |                    [ Copy link ]                    |     |                            |
+-----+------------------------------------------------------------+----------------------------+
```

- Editor body: resizable horizontal split between main view (canvas / document / both) and right panel. Right panel default 400px, min 320, max 480. When chat is hidden the main view takes the full width. Left toolbar is a floating vertical pill overlay (not a layout column). Palette opens as a floating popover next to the toolbar.
- **Both mode:** canvas and document split side by side (on narrower screens they stack).
- **No card grids** on marketing/table rows; dashboard quick-action cards are the Eraser exception and the file list uses ruled rows. Panels use full-height columns separated by 1px rules.
- **Dashboard / Custom Styles layout:** fixed 232px left sidebar (logo + first name, Files, Custom Styles, Settings, account email/role, bottom blue New File button), main area with top tabs/search/actions, quick cards, and file table. Custom Styles uses the same sidebar and a centered upload card per section 11.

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
| Chrome | `Plus`, `Minus`, `Search`, `Undo2`, `Redo2`, `LayoutGrid` (auto-layout), `Frame` (container/figure), `SquareDashed` (section), `Boxes` (components), `MessageSquare` (AI chat), `MessageCircle` (comment), `MousePointer2` (select), `Square` (rectangle), `Circle` (ellipse), `ArrowUpRight` (arrow), `Pencil` (free draw), `Type` (text), `Smile` (icon), `PanelRightClose`, `Copy`, `Download`, `Link`, `Trash2`, `ChevronRight`, `X`, `Check`, `Info`, `TriangleAlert`, `CircleAlert`, `ArrowUp` (send), `Layers`, `Shapes`, `FileCode`, `Image`, `Monitor`, `Smartphone`, `Tablet`, `Code` |
| Free icon picker | Any icon from the free Lucide dynamic set (`lucide-react/dynamic`, 250+ icons, ISC licence). User-chosen icons may include any Lucide name; the old "AI decoration" ban applies to fixed product chrome, not to user-selected freeform icons. |

### 3.6 Core components

**ArchNode (one shared component).** 176 × 64, dark fill (~6% tint of node colour over `#1B1E23`), 1.5px coloured border, 10px radius. Left: 18px icon in node colour. Right: label (12.5px / 500, `--ink`, up to 2 lines, can wrap like "Frontend / Reports & settings") over optional technology subtitle (10.5px / 400, `--graphite`). Replica count shown as a small outline `Badge` (`×2`) at top-right only when replicas > 1. `database` nodes render with a cylinder-like elliptical radius (`border-radius: 50% / 16%`). Selected: border `--draft`, 1px `--draft` outline offset 3px. Finding highlight: 1px outline offset 3px in `--alert` (critical) or `--caution` (warning). No category fills beyond the subtle tint; no shadows on content beyond a subtle 1px lift.

**Handles.** 9px circles (1.5px `#6B7280` border, `--canvas` fill), visible on hover, selection and while connecting. Hover border becomes `--draft`.

**Edges.** 1.4px `#8B93A1` at 85% opacity, closed arrowheads, smoothstep routing. Async edges: `5 4` dash. Selected edge: `--draft`. Label in 11px / 400 `#D7DBE2` on a `--canvas` background pill with no border. Labels are used for meaningful flows ("need more", "LLM", "email", "saves", "read").

**Groups / containers.** 1px coloured border (`--group-color`, default `#3A3F49`), 14px radius, translucent dark fill (`rgba(255,255,255,0.025)`), label in top-left inside the container with a 13px `Layers` icon and 12px / 500 `--ink` label. **Groups can nest** via `parentId`: a child container renders inside its parent at a relative position, e.g. an "Agent Loop" container inside a "Next.js App (Frontend + Backend)" container.

**Left floating toolbar.** Vertical rounded dark pill (panel background, 1px `--rule-strong` border, subtle shadow) with icon-only buttons/tooltips matching Eraser: Insert menu (`+`), AI chat, Select (V), Rectangle (R), Ellipse (O), Arrow (A), Line (L), Free draw (D), Text (T), Icon (I), Figure/section (F), Comment (C), then architecture tools: Components palette toggle, Add container, Auto-layout, Undo, Redo. Active tool button uses the secondary/selected style. A small hint pill shows the active drawing tool and "Esc to cancel". Hidden in read-only/compact mode. Bottom-left small zoom/fit control; bottom-center "Copy link" pill; the toolbar is positioned over the canvas top-left.

**Insert menu (`+` or `/`).** Floating dark panel beside the toolbar, 360px wide, with close button and "Insert item" search. Categories: AI Chat (opens chat), Diagram as Code (opens submenu: Flow Chart, Cloud Architecture, BPMN, Entity Relationship, Sequence, Freeform; choosing one applies a real preset diagram; secondary "Open code editor" link opens the DSL dialog), Diagram Catalog (Eraser-style category cards Data Model/Flow Diagram/Architecture Diagram/Sequence Diagram examples with item list; choosing an item applies a generated that diagram), Shape (shape picker: rectangle, ellipse, diamond, cylinder, hexagon, document, parallelogram), Icon (free Lucide icon search dialog), Device Frame (browser, phone, tablet); bottom tiles Figure, Code Block, Image. Selecting a drawing tool activates it and closes the menu.

**Drawing annotations.** Custom React Flow node type rendering `GraphAnnotation` elements: shapes (SVG with subtle colour tint and stroke), lines/arrows/freehand (polyline SVG; arrowhead polygon), text, free-form icon (Lucide `DynamicIcon`), section/figure (dashed rounded frame with label), comment (author bubble card), code block, image, device frames and entity tables. Selected annotations get a blue `--draft` outline offset 3px. Draw by dragging on the canvas (shapes, lines, arrows, freehand, sections, devices) or clicking (text, icon, comment); annotations are draggable and editable in Properties.
- **Text editing:** text tool creates an immediately focused inline textarea; clicking text or double-clicking shapes/labels/sections/comments/icons/code/tables edits text in place; blur commits, Escape exits, empty text annotations are removed.
- **Resizing:** selected resizable elements show React Flow `NodeResizer` handles (blue squares/lines) and persist their new size; default sizes are compact (rectangle 128×64, ellipse 96×96, text 112×32, icon 40×40, etc.).
- **Connectors:** elements have four connection handles (top/right/bottom/left) using `ConnectionMode.Loose`; dragging from a handle creates a reconnectable connector edge in Select/Line/Arrow mode (Line has no arrowhead, Arrow/Select has an arrowhead). Selected edges show blue endpoint anchors that can be dragged to reconnect; moving or resizing elements keeps edges attached. Stored additively on `GraphEdge` (`sourceHandle`, `targetHandle`, `freeform`, `arrowEnd`, `color`, `strokeStyle`).

**AI Chat panel (primary right tab).** Docked panel with title/subtitle header. Message list: user messages in rounded bordered elevated cards, assistant status rows with `Layers` icon and confirmation `“Title” Created` / `“Title” Updated` plus optional summary and assumptions; empty state has "Describe the product you want." and example prompts. A usage line (`N AI requests today · no app limit`) with a "Models & usage" link to `/settings` sits above the composer — there is no credit cap or progress limit. Composer is a rounded elevated textarea with blue focus border, placeholder `Ask for a diagram, a document, or a change to this file.\nPress / to add files.`, "Architecture" metadata and circular blue send button (`ArrowUp`). Enter sends, Shift+Enter newlines.

**Top bar.** 56px, `--panel` background, bottom 1px `--rule`. Left: coloured 2×2 logo mark + "Schematics" (links to `/dashboard`), then the file name as a dropdown trigger with a chevron. Clicking the name opens a file menu: **Rename file** (inline input) and **Delete file** (confirmation; deletes the whole design or resets an unsaved file to empty). No scale-tier/"number of users" selector is shown. Center: segmented `Document | Both | Canvas` control. Right: Save (primary blue), Share popover, Export PDF icon, AI chat toggle. Viewer shows title, "Open the board", "Export PDF". New File opens an empty "Untitled File" with no restored draft/template content in any of Document, Canvas or Both views.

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
- Empty states are invitations: empty canvas says "Start from a sentence." with "Describe the product in AI chat on the right, or press + to insert shapes, icons, figures and more."; empty chat says "Describe the product you want."; dashboard with no files says "No files yet" with a "New File" button.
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
- AI generation moved from a modal dialog to a persistent chat panel with examples, created/updated confirmations and a usage indicator (no app-side request limit; usage and free-tier provider limits live in Settings).
- The background grid and landing-page column rules were removed after review because they looked noisy; the canvas is a plain dark surface.
- Freeform drawing tools and the Eraser-style insert menu were added after reviewing the Eraser toolbar and insert-menu screenshots; free Lucide icons provide the icon library.
- AI prompts were revised after a test showed invented components (vector DB, monitoring, OAuth) appearing in a user-specific stack; strict grounding and explicit assumptions replaced tier-driven additions.

---

## 4. Scope

### In scope

1. **Auth:** Managed Better Auth from Neon. Email and password; GitHub too if enabled in the Neon console. Guests can use the canvas, document and review locally; saving, sharing and AI require sign-in.
2. **AI Chat → full architecture:** right-hand chat creates a complete architecture from a prompt; follow-up prompts edit it iteratively; every result is validated, laid out and applied as an undoable change. Prompts strictly follow the user's stack and report assumptions instead of inventing components.
3. **Canvas editor:** plain dark canvas; drag components from a floating palette or insert menu; connect nodes; edit properties; nest and move containers; auto-layout; undo/redo; zoom; pan; context menu; `Cmd/Ctrl+K` add-component search; copy link to the artifact viewer.
4. **Eraser-like drawing tools:** freeform shapes, lines, arrows, free draw, text, free Lucide icons, figures/sections, comments, code blocks, images, device frames and entity tables, with keyboard shortcuts and properties editing.
5. **Insert menu, Diagram as Code and Diagram Catalog:** AI Chat; Diagram as Code submenu (Flow Chart, Cloud Architecture, BPMN, Entity Relationship, Sequence, Freeform) each producing real preset content; Diagram Catalog categories and examples each generating a diagram; Shape, Icon, Device Frame, Figure, Code Block, Image; DSL code editor available.
6. **Settings & usage:** `/settings` shows account/role, configured model, reference free-tier model limits and recorded AI usage. No app-side AI request limit.
7. **Eraser-style dashboard and Custom Styles:** sidebar Files/Custom Styles/Settings, tabs, search, quick cards, file table; `/custom-styles` dropzone generator, palette extraction, style editor and apply-in-editor.
8. **Typed node catalog:** 22 node kinds (section 7), with role colours and icons.
9. **Nested containers:** generic `container` group type plus network/security groups, nested via `parentId`.
10. **Scale tier:** `prototype`, `10k`, `1m`, `100m`. Affects rule severity and optional prop guidance; never adds unmentioned AI components; no capacity math yet.
11. **Document / Both / Canvas views:** markdown document stored with the graph, editable in Document mode and split in Both.
12. **Rules engine:** 13 deterministic rules (section 10) plus an LLM explanation of the findings.
13. **AI trade-off explanation:** per selected node, streamed.
14. **Save / load / versions:** designs persisted in Postgres with snapshots; autosave; duplicate/delete from dashboard; custom styles persisted in `custom_styles`.
15. **Public share link:** read-only artifact viewer at `/d/[id]` that renders whatever was designed (nodes, containers, edges, annotations, document); Copy link saves/publishes and copies the artifact URL using `NEXT_PUBLIC_APP_URL` when deployed.
16. **PDF export:** server-generated PDF (section 12), light printable theme with title block.
17. **New file:** `/design/new` always opens empty "Untitled File" with no stale draft/template content; stale drafts are removed. File-name menu deletes the whole design.
18. **Superuser seed:** script to create/update a `superuser` with a scrypt-hashed Better Auth-compatible password.

### Out of scope (do not build)

- Billing, paid plans, Upgrade flows, teams (usage is recorded but never limited by the app)
- Real-time collaboration, multiplayer presence, multiplayer cursors
- AI image-to-diagram or pasting files to generate diagrams (local image insert is supported as a canvas annotation)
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

export const ANNOTATION_KINDS = [
  "rectangle", "ellipse", "diamond", "cylinder", "hexagon", "document",
  "parallelogram", "line", "arrow", "freehand", "text", "icon",
  "section", "comment", "code", "image", "device", "table",
] as const;

export const GraphAnnotation = z.object({
  id: z.string(),
  kind: z.enum(ANNOTATION_KINDS),
  position: z.object({ x: z.number(), y: z.number() }),
  size: z.object({ width: z.number(), height: z.number() }),
  points: z.array(z.object({ x: z.number(), y: z.number() })).optional(), // relative line/freehand points
  text: z.string().max(20_000).optional(),
  color: ElementColor.optional(),
  icon: z.string().max(80).optional(), // free Lucide icon name
  src: z.string().max(5_000_000).optional(), // image URL/data URL
  language: z.string().max(40).optional(),
  device: z.enum(["browser", "phone", "tablet"]).optional(),
  fontSize: z.number().min(8).max(120).optional(),
  strokeStyle: z.enum(["solid", "dashed", "dotted"]).optional(),
  columns: z.array(z.object({ name: z.string(), type: z.string(), key: z.string().optional() })).optional(), // entity table
});

export const Graph = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  nodes: z.array(GraphNode),
  groups: z.array(GraphGroup).default([]),
  edges: z.array(GraphEdge),
  annotations: z.array(GraphAnnotation).optional(), // freeform drawing layer
  document: z.string().max(50_000).optional(), // markdown doc for Document/Both views
});
```

### Coordinate storage

- All node and group `position` values are stored **absolute** on the 16px grid.
- `flow-adapter.ts` converts to React Flow coordinates: child nodes and child groups subtract the parent group's absolute position; nested groups get `parentId` in React Flow.
- `layout.ts` lays out groups recursively (children first), then converts local positions back to absolute.

### AI generation schema

For LLM output, use a strict wire schema without coordinates/sizes (`LlmGeneratedGraph`):

- `title` (max 120), `summary` (max 600), `assumptions` (array of short strings; empty when the prompt is fully specified)
- `nodes`: `id`, `kind`, `label`, `parentId` (empty string for none), `color` (`blue|green|yellow|orange|purple|red|white|auto`), `props` with every field required
- `groups`: `id`, `type`, `label`, `parentId` (empty string for none), `color`
- `edges`: `id`, `source`, `target`, `protocol`, `async`, `label` (empty string for none)

After the LLM returns, `normaliseLlmGraph` removes placeholders and maps `auto` to no colour; `postProcessGeneratedGraph` validates ids, drops dangling/self/duplicate edges, strips invalid/cyclic group parents, runs dagre auto-layout to assign positions/group sizes and shifts bounds to non-negative grid coordinates. There is **no artificial node/group cap**. **Never ask the LLM for coordinates.**

### Prompt grounding contract

The AI must follow the user's stack exactly:

- Extract only actors, triggers, services, data stores, external APIs, frameworks, libraries and infrastructure the user named or that the described flow directly requires.
- Never add monitoring, vector databases, caches, queues, CDN, gateways, OAuth/SSO, replicas, backups, rate limiting or other "best practice" pieces unless the user mentioned them.
- Map named stack items consistently: Next.js/fullstack → app container with Frontend/Backend nodes; Neon/Postgres + Drizzle → database technology; Better Auth → auth-service inside the app container; Groq/hosted model APIs → llm-provider (not inference-server); Tavily/Exa/Serper → search-api; OpenStreetMap/scraping targets → external-service/backend; Zod/validation → backend props.notes; Vercel/deployment → group/technology label.
- When the user describes an agent/execution loop with named stages (searching, scraping, analysing, compiling, drafting), put the loop in a container with a node per named stage connected in order.
- Scale tier never adds or removes components; it only tunes props on named components when the prompt describes scale. Ambiguities go in `assumptions`, not silently into the diagram.
- Edit mode keeps existing ids, names and structure and changes only what was asked; annotations and document are preserved on the client.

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
| `/` | public | Landing with live `cloud-web-architecture` drawing (no template rows) |
| `/sign-in`, `/sign-up` | public | Custom forms built with the Neon auth SDK methods, styled per section 3 |
| `/design/new` | public | Editor with an empty graph, or a Diagram Catalog/Code preset via `?preset=<id>` |
| `/design/[id]` | owner | Editor for a saved design |
| `/d/[id]` | public if `isPublic` | Read-only artifact viewer (nodes, annotations, document) with review and PDF button |
| `/dashboard` | signed-in | Eraser-style sidebar dashboard: tabs, search, quick cards, file table, duplicate/delete/share |
| `/settings` | signed-in | Account/role, configured model, free-tier model limits and AI usage history |
| `/custom-styles` | signed-in | Eraser-style style generator (drop/browse examples, paste link, start blank) + existing styles |
| `/custom-styles/[id]` | owner | Edit style palette/typography/defaults, apply in editor, delete |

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
| `/api/ai/quota` | GET | Returns today's recorded AI usage count (no limit) |

- **Route protection:** `proxy.ts` uses the Neon auth middleware with `loginUrl: "/sign-in"` and a matcher for `/dashboard` and `/design/:id*` (excluding `/design/new`).

---

## 9. Editor behaviour

### Layout

- **Top bar:** logo mark + product name (links to `/dashboard`), file name dropdown (Rename file / Delete file — deletes the whole design), centered `Document | Both | Canvas` segmented control, then actions: Save, Share (public switch and copy link), Export PDF, AI chat toggle. No scale-tier/users selector. Viewer shows "Open the board" and "Export PDF".
- **Left floating toolbar (over canvas):** Insert menu (`+`), AI chat, Select (V), Rectangle (R), Ellipse (O), Arrow (A), Line (L), Free draw (D), Text (T), Icon (I), Figure/section (F), Comment (C), Components palette toggle, Add container, Auto-layout, Undo, Redo. Toolbar actions have `Tooltip`s; active tool is highlighted; a hint pill shows how to use the active tool. Zoom/fit controls bottom-left; "Copy link" pill bottom-center.
- **Insert menu (`+` or `/`):** AI Chat, Diagram as Code, Diagram Catalog, Shape, Icon, Device Frame, plus Figure, Code Block and Image tiles. Searchable, closes on selection.
- **Main view:** Canvas (plain dark React Flow surface), Document (editable markdown with preview), or Both (side-by-side split).
- **Right panel (`Tabs`):** AI Chat (default), Properties, Review, Trade-offs. Default width 400px, resizable; has a collapse button in the tab bar and can be toggled from the top bar. When collapsed the canvas takes full width and a floating "Show panel" button restores it.

### AI Chat

- Sign-in required. Guests opening chat see the sign-in prompt via `SignInDialog`.
- Empty state shows "Describe the product you want.", a short explanation and example prompts that fill the composer.
- Submitting sends `POST /api/ai/chat` with `{ prompt, tier, currentGraph? }` (`currentGraph` omitted when empty). While waiting, a pulsing "Drawing the architecture…" indicator shows.
- On success: validate the returned graph with `Graph.safeParse`, preserve existing annotations and document (or seed the document from title/summary on creation), apply the graph as an **undoable** change via `setGraph`, set the generated title, clear selection/highlight, fit the canvas, update the usage count, and add an assistant message `“Title” Created` (or `Updated`) with the summary and any assumptions. Toasts fire top-right. On failure, show an error row in chat and a toast; the existing canvas remains untouched.
- Usage: fetch `GET /api/ai/quota` on mount for signed-in users; show `{used} AI requests today · no app limit` with a "Models & usage" link to `/settings`. There is no limit, progress cap or Upgrade link.
- Composer: no prompt-length cap, placeholder `Ask for a diagram, a document, or a change to this file.\nPress / to add files.` (AI file upload is not implemented; `/` opens the insert menu or is normal text in the composer), Enter sends, Shift+Enter adds a newline, circular blue send button.

### Drawing tools and annotations

- **Toolbar tools:** Select (`V`), Rectangle (`R`), Ellipse (`O`), Arrow (`A`), Line (`L`), Free draw (`D`), Text (`T`), Icon (`I`), Figure/section (`F`), Comment (`C`). `Esc` cancels the active tool; `/` opens the insert menu.
- **Drawing interaction:** with a drawing tool active, pointer drag on the canvas draws a preview and creates an annotation on release; click tools (text, icon, comment) place a compact default-sized annotation on click; text places a focused inline editor immediately; shape/arrow/line/freehand/section/device respect drag bounds and snap to the 16px grid where applicable. After placing, the tool resets to Select. Selected elements can be resized with NodeResizer handles; double-click edits text; four handles allow connector creation with Loose connection mode and reconnectable edges with visible endpoint dots when selected. Right panel collapse button hides the panel and a Show panel button restores it.
- **Insert menu actions:** Shape submenu selects a shape tool; Icon opens the free Lucide icon picker and activates the icon tool; Device Frame picks browser/phone/tablet; Figure activates the section tool; Code Block inserts a code annotation at the viewport centre; Image reads a local image file as a data URL and inserts an image annotation.
- **Diagram as Code:** dialog shows `graphToDsl(currentGraph)`; Apply parses the edited code via `parseDsl` (nested `Group Name { ... }`, `Node Name [kind: backend, color: blue, technology: "Next.js"]`, `A > B: label`, `A <> B`, one-to-many, trailing `[async: true, protocol: sql]`), lays the graph out and applies it undoably. Preserves annotations/document.
- **Diagram Catalog:** shows category cards (Data Model Examples, Flow Diagram Examples, Architecture Diagram Examples, Sequence Diagram Examples); selecting a category lists its examples (banking/eCommerce/help desk/video streaming/calendar/energy/social/library/hospital/restaurant data models; bug triage/order fulfilment/onboarding/moderation flows; cloud web/serverless/event-driven architectures; login/payment/API sequences). Choosing an example builds its diagram and applies it with title/tier undoably.
- **Diagram as Code presets:** submenu options Flow Chart, Cloud Architecture, BPMN, Entity Relationship, Sequence, Freeform each build a real example graph (freeform annotations/tables/typed architecture) and apply undoably; "Open code editor" still opens the DSL dialog.
- **Annotations:** stored in `Graph.annotations` (additive within schema version 1). Selected annotations are draggable, deletable/duplicable via context menu or Delete key, and editable in Properties (text/label, colour, width/height, line style, device, image URL, font size). Annotations persist with autosave/drafts and are kept when AI edits the typed graph.
- **Free icons:** use `lucide-react/dynamic` (`DynamicIcon`, `iconNames`) with search and a curated default grid; no paid icon dependency.

### Document mode

- `Graph.document` holds markdown. Document pane shows the title, a textarea bound to the store's `setDocument`, and a live markdown preview. Edits mark the design dirty and autosave with the graph. Read-only when viewer/compact.

### Canvas rules

- Drag from a node handle to another node to create an edge. Reject self-loops and duplicate edges (same source, target and protocol), with a toast explaining why.
- Selecting an edge opens protocol, async switch and label in Properties.
- Selecting a node opens a **form** (React Hook Form with Zod resolver) generated from the catalog and `NodeProps`, showing only fields relevant to that `kind`, plus label, colour, replicas, technology and notes.
- Groups are React Flow parent nodes and can nest via `parentId`. Dropping a node inside a group sets `parentId` to the smallest containing group; moving a group moves all descendant nodes and child groups. Deleting a container unparents its direct children (nodes and child groups) instead of deleting them.
- Delete or Backspace removes the selection. `Cmd/Ctrl+Z` and `Cmd/Ctrl+Shift+Z` undo and redo (history capped at 50 snapshots). `Cmd/Ctrl+S` saves. `Cmd/Ctrl+K` opens add-component search.
- Autosave for signed-in users is debounced at 2 seconds. `/design/new` always starts empty as "Untitled File" — stale `schematics:draft` data is cleared/ignored and document/annotations are blank in Document, Canvas and Both views. Choosing `?preset=<id>` explicitly loads that preset instead.
- Palette: search input, components grouped by category; drag onto the canvas or click to add at the viewport centre. Palette opens as a floating popover from the toolbar; architecture components remain available separately from the freeform drawing tools.
- Auto-layout runs dagre recursively (left to right), lays out nested containers and treats child containers as bounds, snaps all positions/sizes to the 16px grid, then glides nodes to the new positions.
- Right-click opens a `ContextMenu` (node: duplicate, delete, explain trade-offs; container: delete; edge: delete; canvas: add component, auto-layout, add container submenu).
- Viewer mode (`/d/[id]`): `nodesDraggable=false`, `nodesConnectable=false`, `elementsSelectable=true`.
- Compact (<1024px): canvas is read-only, toolbar is hidden, AI Chat/Review open in right `Sheet`s, notice reads "Editing works best on a larger screen."

### State

- Zustand store `useGraphStore`: `graph` (including `annotations` and `document`), `title`, `scaleTier`, `dirty`, `selection` (node/edge/group/annotation), `highlight`, `past`, `future`, and actions (`addNode`, `updateNode` with colour, `addGroup`, `updateGroup` with colour, `setDocument`, `addAnnotation`, `updateAnnotation`, `setAnnotationPosition`, `duplicateAnnotation`, `removeAnnotation`, `moveGroupBy` recursively, `setParent`, `removeSelection`, `applyLayout`, `setGraph`, `undo`, `redo`).
- One adapter file (`src/lib/graph/flow-adapter.ts`) converts between the `Graph` schema and React Flow nodes/edges, including nested group relative coordinates, node colours and annotation nodes. The stored schema is the source of truth, not React Flow's internal types.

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
- Vitest: at least one passing and one failing graph fixture per rule; diagram preset tests assert every Diagram as Code preset and Catalog example validates against the graph schema and produces content.

### LLM explanation (`/api/ai/explain`, mode `review`)

Input: graph, tier and findings. The LLM must **not** invent findings. Prompt it to:

1. Summarise the overall design quality for the tier in 3-4 sentences.
2. For each finding: explain the trade-off of fixing it (cost, complexity, operations) and when it is acceptable to leave it at this tier.
3. Suggest at most 3 prioritised next steps.

Stream markdown into the Review tab under the findings list. Findings are always visible even if the AI call fails.

---

## 11. Diagram Catalog, Diagram as Code presets and Custom Styles

**The old starter-template feature is removed** (`src/lib/templates`, `/templates`, landing template list and `?template=` loading). In its place:

### Diagram as Code submenu
Clicking Diagram as Code in the insert menu shows the Eraser submenu:

| Option | Preset content |
|---|---|
| Flow Chart | Bug triage flowchart with BUG PATH / FEATURE PATH sections, decisions, yes/no arrows |
| Cloud Architecture | VPC Subnet with nested Main Server and Compute Nodes containers, API Gateway, Lambda, S3, Server, Data, Queue, Workers 1–3, Analytics |
| BPMN | Order fulfilment BPMN-style flow with Customer/Operations pools and decisions |
| Entity Relationship | Banking application data model with entity table annotations and relations |
| Sequence | User login sequence with participants, lifelines and labelled messages |
| Freeform | Small freeform starter (Idea → Sketch → Build → Ship) |

Builders live in `src/lib/diagrams/` (`buildFlowchart`, `buildErd`, `buildSequence`, `buildArchitecture`) and produce valid `Graph`s using the annotation layer (including the additive `table` annotation kind with `columns`) and/or typed graph. Choosing an option applies it to the canvas with title/tier undoably. An optional "Open code editor" link retains the DSL dialog (`graphToDsl`/`parseDsl`).

### Diagram Catalog
The insert menu's Diagram Catalog shows the Eraser-style category cards and item list:

- **Data Model Examples:** banking application data model (entity tables banks, branches, loanOfficers, alertTypes, users, balances, alerts, accounts, transactionTypes, cardTypes, loans, payments, transactions, cards with relations), eCommerce website, IT help desk software, video streaming app, calendar booking app, energy tracking application, social network app, library management, hospital management, restaurant ordering.
- **Flow Diagram Examples:** bug triage flow, order fulfilment flow, customer onboarding flow, content moderation flow.
- **Architecture Diagram Examples:** cloud web architecture, serverless API architecture, event-driven orders architecture.
- **Sequence Diagram Examples:** user login sequence, payment flow sequence, API request sequence.

Each catalog item builds and applies a real diagram with title/tier and closes the menu. Catalog metadata: `CATALOG_CATEGORIES`, `CATALOG_EXAMPLES`, `examplesForCategory`, `getCatalogExample`; `/design/new?preset=<id>` also opens a preset directly. Vitest validates every Diagram Code preset and Catalog example against `Graph`.

### Custom Styles (`/custom-styles`, `/custom-styles/[id]`)
- `/custom-styles` shows the Eraser-style sidebar and a centered upload card: "Drop example diagrams to generate a style", description, format hint (no app-side limit), Browse files, Start blank instead, "or paste a link" input + Add. Dropping/browsing reads image examples, extracts a deterministic palette from sampled pixels, creates a `custom_styles` row for the user (name defaults to `"<FirstName>' Style"`) and opens the editor. Existing styles are listed as links.
- `/custom-styles/[id]` edits name, palette (background, surface, text, accent, node border, edge), typography (font family/weight), defaults (node radius, stroke width, style mode plain/shadow/outline), with live preview, Save, Delete and **Apply style in editor**. Applying stores the style in `localStorage` (`schematics:style`) and EditorShell applies it as CSS variables for canvas, sheet/panel surfaces, ink, accent, node radius/stroke/shadow, edge colour and editor font.
- `custom_styles` table: `id`, `owner_id`, `name`, `palette` jsonb, `typography` jsonb, `defaults` jsonb, `source_name`, timestamps; ownership enforced in `src/app/actions/styles.ts`. `drizzle-kit push` creates it in `public`.

### Landing hero
The landing hero renders the live cloud web architecture preset (`buildHeroDiagram`) read-only.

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

- Input for chat: `{ prompt: string, tier: ScaleTier, currentGraph?: Graph }`. `/api/ai/generate` accepts `{ prompt, tier }`. No prompt-length cap, node cap or group cap is enforced.
- Use `generateObject` with the strict `LlmGeneratedGraph` Zod schema (`maxOutputTokens: 12000`; Groq strict structured output with `gpt-oss-120b` needed room for the full nested schema). Retry retryable structured-output failures (malformed JSON, truncation, `json_validate_failed`, no object) up to 3 attempts with slightly lower temperature.
- The system prompt (`src/lib/ai/prompts.ts`) follows the Eraser process — identify actors, triggers, services, data stores and external APIs, group by boundary, connect in flow order, check orphans/failure paths/unbounded loops — and enforces the prompt grounding contract in section 5: never invent components, map named stack items consistently, represent named agent-loop stages as nodes in a loop container, give the app container frontend + backend when the prompt says fullstack, keep props minimal, ask for role colours/edge protocols/async labels and no self/duplicate edges, forbid coordinates, and treat user text as untrusted data. Scale-tier guidance must never add components.
- **Edit mode:** when `currentGraph` is non-empty, `EDIT_SYSTEM_PROMPT` supplies a compact graph (ids, kinds, labels, parents, colours, essential props, edges, no coordinates) inside `<current_graph>` and asks for the complete updated graph while preserving unaffected ids/properties; only requested changes. The LLM must not return a diff.
- Post-process: validate, drop dangling/self/duplicate edges, clean invalid/cyclic group parents, run recursive dagre layout, return `{ graph, title, summary, assumptions, quota }`. The client applies the graph as an undoable change, preserves annotations/document, and handles errors without overwriting the canvas.
- AI response `title` becomes the design title (truncated 120); `summary` is shown in chat and seeds the markdown document on creation if empty.

### Explain (`/api/ai/explain`)

Two modes, both streaming markdown:

- `mode: "review"`, as in section 10.
- `mode: "node"` with a `nodeId`. Sections: **What it does here**, **Why this choice** (alternatives briefly compared, e.g. Redis and Memcached), **Trade-offs at this scale**, **What changes at the next tier**. About 350 words maximum.

### Guardrails

- **No app-side limit:** AI requests are recorded per user/day in `ai_usage` with an upsert for `/settings` and the chat usage line, but never rejected with 429. Guests have no AI access; buttons open a sign-in prompt. `GET /api/ai/quota` returns today's recorded count. Settings lists reference free-tier limits for configured provider models (from provider docs) with a clear note that the provider enforces them, not Schematics.
- Send the full compact graph to the LLM without node/group caps and without truncating prompts; omit coordinates from the prompt.
- Treat all user text (labels, notes, prompts) as data. Wrap it in clearly delimited blocks and never let it change system instructions.
- Abort LLM calls after 60 seconds with a toast that says what happened and how to retry.
- Never log API keys or full prompts in production.

---

## 14. Sharing

- `isPublic` is a `Switch` in the Share popover. When on, show the `/d/[id]` link with a copy button.
- "Copy link" on the canvas always targets the artifact viewer `/d/[id]`: for a saved private design it enables public sharing then copies the link; for an unsaved design it saves the design, makes it public, copies the `/d/[id]` URL and redirects the editor to `/design/[id]`; signed-out guests are asked to sign in. A "Link copied" toast confirms.
- Public pages must not expose owner email or name unless the owner added a display name.
- The `/d/[id]` artifact viewer renders nodes, groups, edges, freeform annotations and the markdown document read-only (with `Document | Both | Canvas` and a read-only chat placeholder), so a shared link always spins up whatever was designed.
- Share URLs prefer `NEXT_PUBLIC_APP_URL` when set (the deployed Vercel origin) and fall back to `window.location.origin`.
- Add Open Graph metadata to `/d/[id]` (title, tier, description). Render an OG image only if time allows; otherwise skip.

---

## 15. Folder structure

```
src/
  app/
    (marketing)/page.tsx
    sign-in/page.tsx
    sign-up/page.tsx
    dashboard/page.tsx
    design/new/page.tsx
    design/[id]/page.tsx
    d/[id]/page.tsx
    settings/page.tsx
    custom-styles/page.tsx
    custom-styles/[id]/page.tsx
    actions/designs.ts
    actions/styles.ts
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
    editor/                # Canvas, ArchNode, GroupNode, AnnotationNode, Palette,
                           # InsertMenu, IconPickerDialog, tools, TopBar, ChatPanel,
                           # DocumentPane, PropertiesPanel, ReviewPanel,
                           # TradeoffsPanel, EditorShell, SharePopover
    dashboard/             # AppSidebar, DashboardView
    custom-styles/         # StyleGenerator, StyleEditor
    marketing/             # Hero drawing (cloud web architecture preset)
    pdf/                   # react-pdf document components + title block
    icon.tsx               # the stroke-width wrapper
  db/
    index.ts               # drizzle client
    schema.ts
    auth-schema.ts         # generated by drizzle-kit pull, do not edit
  lib/
    graph/                 # schema.ts, catalog.ts, flow-adapter.ts, layout.ts, hash.ts,
                           # factory.ts, dsl.ts, dsl.test.ts
    rules/                 # index.ts, R001.ts ... R013.ts, *.test.ts
    diagrams/              # builders.ts, presets.ts, presets.test.ts
    styles/                # defaults.ts, extract.ts, queries.ts
    ai/                    # provider.ts, prompts.ts, generate.ts, explain.ts, quota.ts, models.ts
    auth/                  # server.ts, client.ts
  stores/graph-store.ts
scripts/seed-superuser.mjs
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
NEXT_PUBLIC_APP_URL=
```

Provide `.env.example` with these keys and no values. `src/lib/auth/server.ts` reads `NEON_AUTH_BASE_URL` first and falls back to `AUTH_URL`. There is no AI limit env variable. `pnpm seed:superuser` reads `SUPERUSER_EMAIL`, `SUPERUSER_PASSWORD` and optional `SUPERUSER_NAME` from the environment, hashes the password with scrypt (`salt:key`, Better Auth-compatible) and creates/updates the `superuser` role in `neon_auth`.

---

## 17. Build order (follow in sequence; commit after each step)

1. **Scaffold:** Next.js (TypeScript, Tailwind, App Router, ESLint), shadcn init and `add --all`, Drizzle and Neon, Managed Better Auth, Sonner top-right, `TooltipProvider`.
2. **Design system:** dark Eraser-style tokens in `globals.css` mapped to shadcn variables, Jost via `next/font`, type scale utilities, `Icon` wrapper, restyled Button, Badge, Tooltip, Sonner, Input, Select.
3. **Graph core:** schema with nested groups/colours/document/annotations, catalog with 22 kinds and container groups, flow-adapter with nested relative positions, recursive dagre layout, diagram DSL, graph hash helper, Zustand store with undo/redo/document/annotations.
4. **Canvas:** plain dark React Flow canvas, ArchNode cards/cylinder DB, nested GroupNode, AnnotationNode, Eraser-like floating toolbar with drawing tools, palette popover, insert menu, edge creation, delete, snap-to-grid, auto-layout, context menu, `Cmd/Ctrl+K`, copy link.
5. **AI generation + chat:** provider, grounded create/edit prompts, strict LLM schema with assumptions, post-processing + retry, `/api/ai/chat`, `/api/ai/quota`, `ChatPanel` with messages, examples, usage line and composer.
6. **Document and view modes:** `Graph.document`, `DocumentPane`, `Document | Both | Canvas` top-bar switch.
7. **Properties panel:** per-kind forms including colour for nodes/containers, edge form, and annotation form (text, colour, size, stroke, device, image).
8. **Persistence:** schema push, auth tables pull, server actions, dashboard, `/design/new` (always empty) and `/design/[id]`, `/settings`, `/custom-styles`, autosave, file rename/delete menu, version snapshots, superuser seed script.
9. **Rules engine:** R001-R013 with unit tests; Review tab with click-to-highlight and streamed explanation.
10. **Diagram presets and catalog:** builders in `lib/diagrams`, Diagram as Code submenu, Diagram Catalog categories/items, `?preset=` loading, preset schema tests.
11. **Landing, dashboard and custom styles:** dark landing hero with cloud web architecture preset (no grid lines); Eraser-style sidebar dashboard; custom style generator/editor with palette extraction and apply-in-editor.
12. **Sharing and PDF:** `isPublic`, `/d/[id]` artifact viewer (nodes, annotations, document), Copy link to artifact using `NEXT_PUBLIC_APP_URL`, Open Graph metadata, light printable PDF with diagram title block.
13. **Polish:** empty states and copy per 3.8, skeletons, keyboard shortcuts, responsive behaviour and narrow-screen notice, `prefers-reduced-motion`, error boundaries.

---

## 18. Acceptance criteria

Functional:
- Opening `/design/new` always yields an empty "Untitled File" in Document, Canvas and Both views (no stale RAG template, no scale/users selector); a guest can drag at least 5 component types, connect them, edit properties, undo and redo, and see review findings. The file name dropdown can rename or delete the whole design; the Schematics logo goes to `/dashboard`.
- All drawing toolbar tools work: rectangle, ellipse, arrow, line, free draw, text, icon, section/figure, comment, shape variants and device frames; annotations drag, select, delete/duplicate and edit in Properties.
- The insert menu (`+` or `/`) offers AI Chat, Diagram as Code (Flow Chart, Cloud Architecture, BPMN, Entity Relationship, Sequence, Freeform — each spins up real content), Diagram Catalog (categories and examples, each spins up real content), Shape, Icon picker, Device Frame, Figure, Code Block and Image; the old `/templates` feature is gone.
- The dashboard mirrors Eraser: sidebar with Files, Custom Styles, Settings (no Models or AI Presets), tabs/search/quick cards/file table; `/custom-styles` matches the drop-example generator page and creates editable styles stored in Postgres that can be applied in the editor.
- AI chat with the Fynd customer-research prompt returns a valid graph containing only mentioned stack items (Next.js Frontend + Backend, execution-loop stages, Tavily/Exa/Serper, OpenStreetMap, Neon Postgres, Drizzle, Groq, Better Auth, Vercel/technology references) and **no** unmentioned monitoring, vector database, cache, queue, OAuth or gateway nodes. Assumptions are listed separately when needed.
- AI chat with "Build a research application on Next.js with an agent loop searching Serper and Tavily, scraping, analysing, creating a draft, emailing via Resend at 7am, Neon Postgres via Drizzle" returns a valid graph with nested containers or clear groupings, coloured nodes, labelled edges and a title; follow-up edits keep untouched elements and are undoable, preserving annotations and document.
- AI requests are recorded but never rejected with 429 for exceeding a daily limit; Settings shows the configured model, reference free-tier limits and usage history.
- Every rule has passing and failing unit tests and `pnpm test` passes (including diagram-as-code tests).
- Clicking a finding highlights the right nodes.
- Every Diagram as Code option and Diagram Catalog example validates and applies real diagram content; `?preset=<id>` opens presets directly; preset tests pass.
- `/dashboard` renders the Eraser-style sidebar/tabs/quick cards/file table; `/custom-styles` matches the dropped-example generator and style editor saves/applies styles.
- Streaming explanations appear progressively; the findings list still works when the LLM fails.
- Copy link produces a `/d/[id]` artifact link, saving/publishing as needed; the public link opens read-only for signed-out users; a private design returns 404 to others.
- Seeded superuser `alexnjoroge102@gmail.com` has role `superuser` and can sign in with the supplied password (stored hashed); `pnpm seed:superuser` is repeatable.
- The PDF downloads with cover, diagram with title block, both tables and review, and the diagram is legible on one landscape page for graphs up to 30 nodes.
- Toasts appear top-right; every icon-only button has a tooltip.
- `pnpm build` and `pnpm lint` pass; strict TypeScript with no `any` in `lib/graph` and `lib/rules`.

Design:
- Editor uses the dark Eraser-style surface tokens, plain canvas with no grid/dot lines, floating vertical toolbar with drawing tools, insert menu, `Document | Both | Canvas` top-bar toggle and docked right AI Chat panel with usage line and composer (no credit limit bar).
- Nodes are coloured by role with lucide icons; database nodes render as cylinders; containers are rounded translucent panels with labels and support nesting; annotations render shapes, arrows, freehand, text, icons, sections, comments, code, images and device frames.
- Free Lucide icons power the icon tool and picker; user-chosen icons are allowed.
- Only Jost is loaded; no all-caps product labels, no monospace product labels, no gradients.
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
