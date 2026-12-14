import { MarkerType, type Edge, type Node } from "@xyflow/react"

import type { Severity } from "@/lib/rules/types"
import type { Graph, GraphEdge, GraphNode, NodeKind, NodeProps } from "./schema"
import { CATALOG } from "./catalog"

export const NODE_WIDTH = 176
export const NODE_HEIGHT = 64
export const GRID = 16

export interface ArchNodeData extends Record<string, unknown> {
  kind: NodeKind
  label: string
  props: NodeProps
  highlight: Severity | null
}

export interface GroupNodeData extends Record<string, unknown> {
  type: string
  label: string
}

export type ArchFlowNode = Node<ArchNodeData, "arch">
export type GroupFlowNode = Node<GroupNodeData, "groupNode">
export type FlowNode = ArchFlowNode | GroupFlowNode
export type FlowEdge = Edge<{ async: boolean; protocol: string }>

export const snap = (value: number) => Math.round(value / GRID) * GRID

export function toFlow(
  graph: Graph,
  options: {
    highlight?: { ids: string[]; severity: Severity } | null
    readOnly?: boolean
  } = {},
): { nodes: FlowNode[]; edges: FlowEdge[] } {
  const groupPositions = new Map(graph.groups.map((group) => [group.id, group.position]))
  const highlight = options.highlight
  const highlighted = new Set(highlight?.ids ?? [])
  const draggable = !options.readOnly

  const groupNodes: GroupFlowNode[] = graph.groups.map((group) => ({
    id: group.id,
    type: "groupNode",
    position: group.position,
    data: { type: group.type, label: group.label },
    style: { width: group.size.width, height: group.size.height },
    zIndex: -1,
    draggable,
    selectable: true,
    connectable: false,
    className: "group-flow-node",
  }))

  const nodeNodes: ArchFlowNode[] = graph.nodes.map((node) => {
    const parent = node.parentId ? groupPositions.get(node.parentId) : undefined
    return {
      id: node.id,
      type: "arch",
      position: parent
        ? { x: node.position.x - parent.x, y: node.position.y - parent.y }
        : node.position,
      data: {
        kind: node.kind,
        label: node.label,
        props: node.props,
        highlight: highlighted.has(node.id) ? (highlight?.severity ?? null) : null,
      },
      parentId: node.parentId,
      draggable,
      selectable: true,
    }
  })

  const edges: FlowEdge[] = graph.edges.map((edge) => ({
    id: edge.id,
    source: edge.source,
    target: edge.target,
    type: "smoothstep",
    label: edge.label,
    data: { async: edge.async, protocol: edge.protocol },
    markerEnd: {
      type: MarkerType.ArrowClosed,
      width: 14,
      height: 14,
      color: "#1C2430",
    },
    style: edge.async ? { strokeDasharray: "4 4" } : undefined,
    labelStyle: { fill: "#1C2430", fontSize: 12, fontFamily: "inherit" },
    labelBgStyle: { fill: "#FFFFFF", stroke: "none" },
    labelBgPadding: [4, 2],
    labelBgBorderRadius: 2,
  }))

  return { nodes: [...groupNodes, ...nodeNodes], edges }
}

export function absoluteNodePosition(
  node: Pick<Node, "position" | "parentId">,
  nodes: Pick<Node, "id" | "position">[],
) {
  if (!node.parentId) return node.position
  const parent = nodes.find((candidate) => candidate.id === node.parentId)
  if (!parent) return node.position
  return {
    x: node.position.x + parent.position.x,
    y: node.position.y + parent.position.y,
  }
}

export function flowNodeToGraphNode(
  node: Pick<Node, "id" | "position" | "parentId">,
  graph: Graph,
): GraphNode | null {
  const stored = graph.nodes.find((candidate) => candidate.id === node.id)
  if (!stored) return null
  const parent = node.parentId
    ? graph.groups.find((candidate) => candidate.id === node.parentId)
    : undefined
  return {
    ...stored,
    position: {
      x: snap(node.position.x + (parent?.position.x ?? 0)),
      y: snap(node.position.y + (parent?.position.y ?? 0)),
    },
  }
}

export function graphEdgeToFlow(edge: GraphEdge): GraphEdge {
  return edge
}

export function catalogLabel(kind: NodeKind) {
  return CATALOG[kind].label
}
