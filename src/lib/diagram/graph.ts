import {
  isFlowNodeKind,
  SCHEMA_VERSION,
  type ElementColor,
  type Graph,
  type GraphEdge,
  type GraphGroup,
  type GraphNode,
  type NodeKind,
} from "@/lib/graph/schema"

import type { DiagramLayout } from "./layout"
import type {
  Diagram,
  DiagramEdge,
  DiagramGroup,
  DiagramNode,
  DiagramNodeKind,
  DiagramType,
} from "./schema"

const COLOR_FOR_KIND: Record<DiagramNodeKind, ElementColor> = {
  start: "green",
  step: "blue",
  decision: "yellow",
  end: "green",
  failure: "red",
  store: "green",
  external: "orange",
  actor: "white",
}

const round = (value: number) => Math.round(value * 100) / 100

function edgeId(from: string, to: string, index: number) {
  return `edge_${from}_${to}_${index}`
}

/**
 * Converts the validated, laid-out diagram into the canvas Graph model.
 * Positions and edge routes come from ELK; the model never supplies them.
 */
export function diagramToGraph(diagram: Diagram, layout: DiagramLayout): Graph {
  const nodes: GraphNode[] = diagram.nodes.map((node) => {
    const box = layout.nodes[node.id]
    return {
      id: node.id,
      kind: node.kind,
      label: node.label,
      ...(node.detail ? { detail: node.detail } : {}),
      ...(node.icon ? { icon: node.icon } : {}),
      position: {
        x: round(box?.x ?? 0),
        y: round(box?.y ?? 0),
      },
      ...(node.group ? { parentId: node.group } : {}),
      color: COLOR_FOR_KIND[node.kind],
      props: { replicas: 1 },
    }
  })

  const groups: GraphGroup[] = diagram.groups.map((group) => {
    const box = layout.groups[group.id]
    return {
      id: group.id,
      type: "container",
      label: group.label,
      position: {
        x: round(box?.x ?? 0),
        y: round(box?.y ?? 0),
      },
      size: {
        width: round(box?.width ?? 320),
        height: round(box?.height ?? 192),
      },
      ...(group.parent ? { parentId: group.parent } : {}),
      color: "white",
    }
  })

  const edges: GraphEdge[] = diagram.edges.map((edge, index) => {
    const points = layout.edges[index]?.points ?? []
    return {
      id: edgeId(edge.from, edge.to, index),
      source: edge.from,
      target: edge.to,
      protocol: "https",
      async: edge.style === "dashed",
      ...(edge.label ? { label: edge.label } : {}),
      ...(edge.style === "dashed" ? { strokeStyle: "dashed" as const } : {}),
      ...(points.length >= 2
        ? {
            routing: points.map((point) => ({
              x: round(point.x),
              y: round(point.y),
            })),
          }
        : {}),
    }
  })

  return {
    schemaVersion: SCHEMA_VERSION,
    nodes,
    groups,
    edges,
    diagram: {
      type: diagram.type,
      direction: diagram.direction,
      assumptions: diagram.assumptions,
    },
  }
}

function titleCase(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

const LEGACY_KIND_MAP: Record<string, DiagramNodeKind> = {
  client: "actor",
  database: "store",
  cache: "store",
  queue: "store",
  "object-storage": "store",
  "vector-db": "store",
  "external-service": "external",
  "search-api": "external",
  "llm-provider": "external",
  email: "external",
  inbox: "external",
}

function legacyKind(kind: NodeKind): DiagramNodeKind {
  if (isFlowNodeKind(kind)) return kind
  return LEGACY_KIND_MAP[kind] ?? "step"
}

function sanitiseId(raw: string, fallbackPrefix: string, used: Set<string>) {
  let id = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "")
  if (!/^[a-z]/.test(id)) id = `${fallbackPrefix}_${id}`
  if (!id) id = `${fallbackPrefix}_${used.size + 1}`
  let candidate = id.slice(0, 40)
  let suffix = 2
  while (used.has(candidate)) {
    candidate = `${id.slice(0, 34)}_${suffix}`
    suffix += 1
  }
  used.add(candidate)
  return candidate
}

export function graphHasContent(graph: Pick<Graph, "nodes" | "groups"> | null | undefined) {
  return Boolean(graph && (graph.nodes.length > 0 || graph.groups.length > 0))
}

/**
 * Rebuilds the wire Diagram from a stored canvas Graph so follow-up AI edits
 * can preserve ids, labels and structure. Legacy architecture graphs are mapped
 * to the closest diagram kinds.
 */
export function graphToDiagram(graph: Graph, title = "Untitled diagram"): Diagram | null {
  if (!graphHasContent(graph)) return null

  const nodeIds = new Set(graph.nodes.map((node) => node.id))
  const groupIds = new Set(graph.groups.map((group) => group.id))
  const validGroupOf = (node: GraphNode) =>
    node.parentId && groupIds.has(node.parentId) ? node.parentId : undefined
  const validParentOf = (group: GraphGroup) =>
    group.parentId && groupIds.has(group.parentId) && group.parentId !== group.id
      ? group.parentId
      : undefined

  const usedNodeIds = new Set<string>()
  const usedGroupIds = new Set<string>()
  const nodeIdMap = new Map<string, string>()
  const groupIdMap = new Map<string, string>()

  for (const group of graph.groups) {
    groupIdMap.set(group.id, sanitiseId(group.id, "group", usedGroupIds))
  }
  for (const node of graph.nodes) {
    nodeIdMap.set(node.id, sanitiseId(node.id, "node", usedNodeIds))
  }

  const groups: DiagramGroup[] = graph.groups.map((group) => {
    const parent = validParentOf(group)
    return {
      id: groupIdMap.get(group.id)!,
      label: (group.label || "Container").slice(0, 40),
      ...(parent ? { parent: groupIdMap.get(parent)! } : {}),
    }
  })

  const nodes: DiagramNode[] = graph.nodes.map((node) => {
    const group = validGroupOf(node)
    const kind = legacyKind(node.kind)
    const detail = node.detail ?? node.props.technology
    return {
      id: nodeIdMap.get(node.id)!,
      label: (node.label || "Step").slice(0, 40),
      ...(detail && detail.trim().toLowerCase() !== node.label.trim().toLowerCase()
        ? { detail: detail.slice(0, 60) }
        : {}),
      kind,
      ...(node.icon ? { icon: node.icon.slice(0, 80) } : {}),
      ...(group ? { group: groupIdMap.get(group)! } : {}),
    }
  })

  const edges: DiagramEdge[] = []
  for (const edge of graph.edges) {
    if (!nodeIds.has(edge.source) || !nodeIds.has(edge.target)) continue
    if (edge.source === edge.target) continue
    const from = nodeIdMap.get(edge.source)!
    const to = nodeIdMap.get(edge.target)!
    edges.push({
      from,
      to,
      ...(edge.label ? { label: edge.label.slice(0, 24) } : {}),
      style:
        edge.async || edge.strokeStyle === "dashed" || edge.strokeStyle === "dotted"
          ? "dashed"
          : "solid",
    })
  }

  const allFlow = graph.nodes.every((node) => isFlowNodeKind(node.kind))
  const type: DiagramType =
    graph.diagram?.type ?? (allFlow ? "flowchart" : "architecture")

  return {
    type,
    title: title.slice(0, 80),
    direction: graph.diagram?.direction ?? "right",
    groups,
    nodes,
    edges,
    assumptions: (graph.diagram?.assumptions ?? []).slice(0, 5),
  }
}

export function diagramSummary(diagram: Diagram) {
  const kindLabel =
    diagram.type === "flowchart"
      ? "Flowchart"
      : diagram.type === "erd"
        ? "Entity relationship diagram"
        : `${titleCase(diagram.type)} diagram`
  return `${kindLabel} with ${diagram.nodes.length} nodes and ${diagram.edges.length} connections.`
}
