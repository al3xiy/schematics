import { CATALOG } from "./catalog"
import { createEdge, createGroup, createNode, isGroupType } from "./factory"
import { snap } from "./flow-adapter"
import { layoutBounds, layoutGraph } from "./layout"
import {
  ELEMENT_COLORS,
  SCHEMA_VERSION,
  isNodeKind,
  type EdgeProtocol,
  type ElementColor,
  type Graph,
  type GraphEdge,
  type GraphGroup,
  type GraphNode,
  type GroupType,
  type NodeKind,
} from "./schema"

const ICON_TO_KIND: Record<string, NodeKind> = {
  database: "database",
  server: "backend",
  monitor: "client",
  globe: "cdn",
  cloud: "external-service",
  clock: "trigger",
  search: "search-api",
  send: "email",
  inbox: "inbox",
  cpu: "llm-provider",
  key: "auth-service",
  shield: "auth-service",
  "hard-drive": "object-storage",
  network: "vector-db",
  activity: "monitoring",
  list: "queue",
  cog: "worker",
  "door-open": "api-gateway",
  "arrow-left-right": "reverse-proxy",
  split: "load-balancer",
  waypoints: "llm-gateway",
}

function stripQuotes(value: string) {
  const trimmed = value.trim()
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1)
  }
  return trimmed
}

function parseAttrs(raw: string | undefined): Record<string, string> {
  const result: Record<string, string> = {}
  if (!raw) return result
  for (const part of raw.split(",")) {
    const index = part.indexOf(":")
    if (index === -1) continue
    const key = part.slice(0, index).trim().toLowerCase()
    const value = stripQuotes(part.slice(index + 1))
    if (key) result[key] = value
  }
  return result
}

function parseColor(value: string | undefined): ElementColor | undefined {
  if (!value) return undefined
  return (ELEMENT_COLORS as readonly string[]).includes(value)
    ? (value as ElementColor)
    : undefined
}

function escapeName(name: string) {
  return /[[\]{}>]/.test(name) ? `"${name.replaceAll('"', '\\"')}"` : name
}

function uniqueId(prefix: string, used: Set<string>) {
  let index = 1
  while (used.has(`${prefix}-${index}`)) index += 1
  const id = `${prefix}-${index}`
  used.add(id)
  return id
}

export interface DslParseResult {
  ok: boolean
  graph?: Graph
  error?: string
}

/**
 * Parses a small Eraser-style diagram-as-code language into the typed graph.
 * Supports nested `Group Name { ... }`, `Node Name [kind: backend, color: blue]`,
 * and `A > B: label` / `A <> B: label` / `A > B, C: label` edges.
 */
export function parseDsl(code: string, base?: Graph): DslParseResult {
  const lines = code.split(/\r?\n/)
  const groups: GraphGroup[] = []
  const nodes: GraphNode[] = []
  const usedIds = new Set<string>()
  const groupStack: GraphGroup[] = []
  const nameToId = new Map<string, string>()
  const pendingEdges: {
    source: string
    targets: string[]
    label?: string
    async: boolean
    protocol: EdgeProtocol
    bidirectional: boolean
  }[] = []

  try {
    for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
      let line = lines[lineIndex].trim()
      if (!line || line.startsWith("//") || line.startsWith("#")) continue
      line = line.replace(/;$/, "")

      const groupMatch = line.match(/^Group\s+(.+?)(?:\s*\[([^\]]+)\])?\s*\{\s*$/i)
      if (groupMatch) {
        const label = stripQuotes(groupMatch[1])
        const attrs = parseAttrs(groupMatch[2])
        const typeAttr = attrs.type ?? attrs.kind
        const type: GroupType =
          typeAttr && isGroupType(typeAttr) ? typeAttr : "container"
        const group = createGroup(type, { x: 0, y: 0 }, {
          id: uniqueId("group", usedIds),
          label: label.slice(0, 60),
          parentId: groupStack[groupStack.length - 1]?.id,
          color: parseColor(attrs.color),
          size: { width: 480, height: 320 },
        })
        groups.push(group)
        groupStack.push(group)
        nameToId.set(label, group.id)
        continue
      }

      if (line === "}") {
        if (groupStack.length === 0) {
          throw new Error(`Line ${lineIndex + 1}: unexpected closing brace.`)
        }
        groupStack.pop()
        continue
      }

      const nodeMatch = line.match(/^Node\s+(.+?)(?:\s*\[([^\]]+)\])?\s*$/i)
      if (nodeMatch) {
        const label = stripQuotes(nodeMatch[1])
        const attrs = parseAttrs(nodeMatch[2])
        const kindAttr = attrs.kind?.toLowerCase()
        const iconKind = attrs.icon ? ICON_TO_KIND[attrs.icon.toLowerCase()] : undefined
        const kind: NodeKind =
          kindAttr && isNodeKind(kindAttr)
            ? kindAttr
            : iconKind ?? "backend"
        const parent = groupStack[groupStack.length - 1]
        const node = createNode(kind, { x: 0, y: 0 }, {
          id: uniqueId("node", usedIds),
          label: label.slice(0, 60),
          parentId: parent?.id,
          color: parseColor(attrs.color),
          props: {
            ...CATALOG[kind].defaultProps,
            ...(attrs.technology ? { technology: attrs.technology.slice(0, 60) } : {}),
          },
        })
        nodes.push(node)
        nameToId.set(label, node.id)
        continue
      }

      if (/^(direction|colorMode|styleMode|typeface)\b/i.test(line)) continue

      let edgeLine = line
      let edgeAttrs: Record<string, string> = {}
      const trailingAttrs = edgeLine.match(/\s*\[([^\]]+)\]\s*$/)
      if (trailingAttrs) {
        edgeAttrs = parseAttrs(trailingAttrs[1])
        edgeLine = edgeLine.slice(0, trailingAttrs.index).trim()
      }

      const edgeMatch = edgeLine.match(
        /^(.+?)\s*(<>|>|<)\s*(.+?)(?::\s*(.*))?$/,
      )
      if (edgeMatch) {
        const sourceName = stripQuotes(edgeMatch[1])
        const operator = edgeMatch[2]
        const targetNames = edgeMatch[3]
          .split(",")
          .map((target) => stripQuotes(target))
          .filter(Boolean)
        const label = edgeMatch[4] ? stripQuotes(edgeMatch[4]).slice(0, 60) : undefined
        const sourceId = nameToId.get(sourceName)
        if (!sourceId) {
          throw new Error(`Line ${lineIndex + 1}: unknown node "${sourceName}".`)
        }
        const targetIds = targetNames.map((targetName) => {
          const id = nameToId.get(targetName)
          if (!id) {
            throw new Error(`Line ${lineIndex + 1}: unknown node "${targetName}".`)
          }
          return id
        })
        pendingEdges.push({
          source: sourceId,
          targets: targetIds,
          label,
          async: edgeAttrs.async === "true",
          protocol:
            edgeAttrs.protocol &&
            ["https", "http", "grpc", "websocket", "sql", "tcp", "amqp", "kafka", "other"].includes(
              edgeAttrs.protocol,
            )
              ? (edgeAttrs.protocol as EdgeProtocol)
              : "https",
          bidirectional: operator === "<>",
        })
        continue
      }
    }

    if (groupStack.length > 0) {
      throw new Error("Missing closing brace for a Group.")
    }
    if (nodes.length === 0) {
      throw new Error("Add at least one Node before applying code.")
    }

    const edges: GraphEdge[] = []
    for (const pending of pendingEdges) {
      for (const target of pending.targets) {
        edges.push(
          createEdge(pending.source, target, {
            id: uniqueId("edge", usedIds),
            label: pending.label,
            async: pending.async,
            protocol: pending.protocol,
          }),
        )
        if (pending.bidirectional) {
          edges.push(
            createEdge(target, pending.source, {
              id: uniqueId("edge", usedIds),
              label: pending.label,
              async: pending.async,
              protocol: pending.protocol,
            }),
          )
        }
      }
    }

    const laid = layoutGraph({
      schemaVersion: SCHEMA_VERSION,
      nodes,
      groups,
      edges,
      annotations: base?.annotations,
      document: base?.document,
    })
    const bounds = layoutBounds(laid)
    const shiftX = -Math.min(0, bounds.x)
    const shiftY = -Math.min(0, bounds.y)
    const graph: Graph = {
      ...laid,
      nodes: laid.nodes.map((node) => ({
        ...node,
        position: { x: snap(node.position.x + shiftX), y: snap(node.position.y + shiftY) },
      })),
      groups: laid.groups.map((group) => ({
        ...group,
        position: {
          x: snap(group.position.x + shiftX),
          y: snap(group.position.y + shiftY),
        },
      })),
    }
    return { ok: true, graph }
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Couldn't parse the diagram code.",
    }
  }
}

/** Serialises the typed architecture graph to a readable diagram-as-code block. */
export function graphToDsl(graph: Graph): string {
  const lines: string[] = ["direction right", "colorMode pastel", "styleMode plain", "typeface clean", ""]
  const nodeById = new Map(graph.nodes.map((node) => [node.id, node]))

  const emitNode = (node: GraphNode, indent: string) => {
    const attrs = [`kind: ${node.kind}`]
    if (node.color) attrs.push(`color: ${node.color}`)
    if (node.props.technology) attrs.push(`technology: ${node.props.technology}`)
    lines.push(`${indent}Node ${escapeName(node.label)} [${attrs.join(", ")}]`)
  }

  const emitGroup = (group: GraphGroup, indent: string) => {
    const attrs: string[] = []
    if (group.type !== "container") attrs.push(`type: ${group.type}`)
    if (group.color) attrs.push(`color: ${group.color}`)
    lines.push(
      `${indent}Group ${escapeName(group.label)}${attrs.length ? ` [${attrs.join(", ")}]` : ""} {`,
    )
    for (const node of graph.nodes.filter((child) => child.parentId === group.id)) {
      emitNode(node, `${indent}  `)
    }
    for (const child of graph.groups.filter((candidate) => candidate.parentId === group.id)) {
      emitGroup(child, `${indent}  `)
    }
    lines.push(`${indent}}`)
  }

  const rootGroups = graph.groups.filter((group) => !group.parentId)
  const rootNodes = graph.nodes.filter((node) => !node.parentId)
  for (const group of rootGroups) emitGroup(group, "")
  for (const node of rootNodes) emitNode(node, "")

  if (graph.edges.length > 0) lines.push("")
  for (const edge of graph.edges) {
    const source = nodeById.get(edge.source)
    const target = nodeById.get(edge.target)
    if (!source || !target) continue
    const label = edge.label ? `: ${edge.label}` : ""
    const attrs: string[] = []
    if (edge.async) attrs.push("async: true")
    if (edge.protocol !== "https") attrs.push(`protocol: ${edge.protocol}`)
    lines.push(
      `${escapeName(source.label)} > ${escapeName(target.label)}${label}${attrs.length ? ` [${attrs.join(", ")}]` : ""}`,
    )
  }

  return lines.join("\n").trim() + "\n"
}
