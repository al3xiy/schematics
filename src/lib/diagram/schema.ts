import { z } from "zod"

export const DiagramType = z.enum(["flowchart", "architecture", "sequence", "erd"])
export type DiagramType = z.infer<typeof DiagramType>

export const DiagramNodeKind = z.enum([
  "start",
  "step",
  "decision",
  "end",
  "failure",
  "store",
  "external",
  "actor",
])
export type DiagramNodeKind = z.infer<typeof DiagramNodeKind>

export const Tier = z.enum(["client", "frontend", "backend", "data", "external"])
export type Tier = z.infer<typeof Tier>

export const ALLOWED_LUCIDE_ICONS = [
  "user",
  "users",
  "smartphone",
  "monitor",
  "globe",
  "lock",
  "key",
  "shield-check",
  "upload",
  "download",
  "server",
  "database",
  "cloud",
  "hard-drive",
  "link",
  "clock",
  "timer",
  "trash-2",
  "mail",
  "bell",
  "cpu",
  "search",
  "file-text",
  "image",
  "video",
  "layers",
  "workflow",
  "git-branch",
  "container",
  "network",
  "credit-card",
  "bar-chart",
  "settings",
  "zap",
  "check-circle",
  "x-circle",
  "play",
  "help-circle",
  "log-in",
  "share-2",
] as const

export const KNOWN_BRAND_SLUGS = [
  "nextdotjs",
  "python",
  "fastapi",
  "cloudflare",
  "postgresql",
  "vercel",
  "redis",
  "docker",
  "kubernetes",
  "github",
] as const

const Id = z.string().regex(/^[a-z][a-z0-9_]*$/, "use lowercase snake_case ids")
export const DiagramIcon = z
  .string()
  .regex(
    /^(lucide|brand):[a-z0-9-]+$/,
    "icon must be lucide:<name> or brand:<slug>",
  )

export const NodeSchema = z.object({
  id: Id,
  label: z.string().min(2).max(40),
  detail: z.string().max(60).optional(),
  kind: DiagramNodeKind,
  icon: DiagramIcon.optional(),
  group: Id.optional(),
})
export type DiagramNode = z.infer<typeof NodeSchema>

export const EdgeSchema = z.object({
  from: Id,
  to: Id,
  label: z.string().max(24).optional(),
  style: z.enum(["solid", "dashed"]).default("solid"),
})
export type DiagramEdge = z.infer<typeof EdgeSchema>

export const GroupSchema = z.object({
  id: Id,
  label: z.string().min(2).max(40),
  tier: Tier.optional(), // required when type === "architecture"
  parent: Id.optional(),
})
export type DiagramGroup = z.infer<typeof GroupSchema>

export const BreakdownSchema = z.object({
  title: z.string().default("Flow"),
  steps: z.array(z.string().min(10).max(220)).min(4).max(7),
})
export type Breakdown = z.infer<typeof BreakdownSchema>

export const DiagramSchema = z
  .object({
    type: DiagramType,
    title: z.string().max(80),
    direction: z.enum(["right", "down"]).default("right"),
    groups: z.array(GroupSchema).default([]),
    nodes: z.array(NodeSchema).min(3).max(16),
    edges: z.array(EdgeSchema).min(2),
    breakdown: BreakdownSchema.optional(), // required when type === "architecture"
    assumptions: z.array(z.string().max(240)).max(5).default([]),
  })
  .superRefine((d, ctx) => {
    const add = (message: string) => ctx.addIssue({ code: "custom", message })

    const ids = new Set<string>()
    for (const n of d.nodes) {
      if (ids.has(n.id)) add(`duplicate node id: ${n.id}`)
      ids.add(n.id)
    }

    const groupIds = new Set<string>()
    for (const g of d.groups) {
      if (groupIds.has(g.id)) add(`duplicate group id: ${g.id}`)
      groupIds.add(g.id)
    }
    for (const g of d.groups) {
      if (g.parent && !groupIds.has(g.parent)) {
        add(`group ${g.id} uses unknown parent ${g.parent}`)
      }
    }
    const groupParent = new Map(d.groups.map((g) => [g.id, g.parent]))
    for (const g of d.groups) {
      let current = g.parent
      const seen = new Set<string>([g.id])
      while (current) {
        if (seen.has(current)) {
          add(`group ${g.id} has a cyclic parent`)
          break
        }
        seen.add(current)
        current = groupParent.get(current)
      }
    }

    for (const n of d.nodes) {
      if (n.group && !groupIds.has(n.group)) add(`node ${n.id} uses unknown group ${n.group}`)
      if (n.detail && n.detail.trim().toLowerCase() === n.label.trim().toLowerCase()) {
        add(`node ${n.id}: detail repeats the label`)
      }
    }
    if (d.type !== "architecture") {
      for (const g of d.groups) {
        const members = d.nodes.filter((n) => n.group === g.id).length
        const children = d.groups.filter((x) => x.parent === g.id).length
        if (members + children < 2) add(`group ${g.id} needs at least 2 members`)
      }
    }

    const out = new Map<string, number>()
    const inn = new Map<string, number>()
    for (const e of d.edges) {
      if (!ids.has(e.from)) add(`edge from unknown node ${e.from}`)
      if (!ids.has(e.to)) add(`edge to unknown node ${e.to}`)
      out.set(e.from, (out.get(e.from) ?? 0) + 1)
      inn.set(e.to, (inn.get(e.to) ?? 0) + 1)
    }

    for (const n of d.nodes) {
      if (!out.has(n.id) && !inn.has(n.id)) add(`orphan node: ${n.id}`)
    }

    if (d.type === "flowchart") {
      const starts = d.nodes.filter((n) => n.kind === "start")
      const ends = d.nodes.filter((n) => n.kind === "end" || n.kind === "failure")
      if (starts.length !== 1) {
        add(`flowchart needs exactly one start, found ${starts.length}`)
      }
      if (ends.length < 1) add("flowchart needs at least one end or failure node")

      for (const n of d.nodes.filter((x) => x.kind === "decision")) {
        const outgoing = d.edges.filter((e) => e.from === n.id)
        if (outgoing.length < 2) add(`decision ${n.id} needs at least 2 outgoing edges`)
        if (outgoing.some((e) => !e.label)) {
          add(`decision ${n.id}: every outgoing edge needs a label`)
        }
      }
    }

    if (d.type === "architecture") {
      if (d.nodes.length > 14) {
        add(`architecture needs at most 14 nodes, found ${d.nodes.length}`)
      }
      if (d.groups.length < 2) {
        add(`architecture needs at least 2 groups, found ${d.groups.length}`)
      }
      const actors = d.nodes.filter((n) => n.kind === "actor")
      if (actors.length < 1) add("architecture needs at least one actor")
      for (const n of d.nodes) {
        if (n.kind !== "actor" && !n.group) {
          add(`architecture node ${n.id} needs a group`)
        }
      }
      for (const g of d.groups) {
        if (!g.tier) add(`architecture group ${g.id} needs a tier`)
      }
      for (const e of d.edges) {
        if (!e.label) add(`architecture edge ${e.from}->${e.to} needs a label`)
      }
      if (!d.breakdown) {
        add("architecture needs a breakdown")
      }
    }
  })

export type Diagram = z.infer<typeof DiagramSchema>

/** Formats Zod issues as one line each (`path: message`) for the repair prompt. */
export function formatDiagramIssues(error: z.ZodError): string[] {
  return error.issues.map((issue) => {
    const path = issue.path.length > 0 ? issue.path.join(".") : "(root)"
    return `${path}: ${issue.message}`
  })
}

/**
 * Warnings do not fail validation (for example a component omitted from the
 * written breakdown). They are surfaced in the generation result.
 */
export function diagramWarnings(diagram: Diagram): string[] {
  const warnings: string[] = []
  if (diagram.type === "architecture" && diagram.breakdown) {
    const text = diagram.breakdown.steps.join(" ").toLowerCase()
    for (const node of diagram.nodes) {
      if (!text.includes(node.label.toLowerCase())) {
        warnings.push(
          `node ${node.id} ("${node.label}") is not mentioned in breakdown.steps`,
        )
      }
    }
  }
  return warnings
}

export function diagramJsonSchema() {
  return z.toJSONSchema(DiagramSchema)
}
