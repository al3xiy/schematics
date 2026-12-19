import { MarkerType, type Edge, type Node } from "@xyflow/react"

import type { Severity } from "@/lib/rules/types"
import { sizeForGraphNode } from "@/lib/diagram/sizing"
import {
  isFlowNodeKind,
  type AnnotationPoint,
  type ElementColor,
  type Graph,
  type GraphAnnotation,
  type GraphEdge,
  type GraphNode,
  type GroupType,
  type NodeKind,
  type NodeProps,
} from "./schema"
import {
  CATALOG,
  ELEMENT_COLOR_HEX,
  GROUP_DEFAULT_COLOR,
  nodeColor,
} from "./catalog"

export const NODE_WIDTH = 176
export const NODE_HEIGHT = 64
export const GRID = 16

export interface ArchNodeData extends Record<string, unknown> {
  kind: NodeKind
  label: string
  detail?: string
  icon?: string
  technology?: string
  color: ElementColor
  props: NodeProps
  highlight: Severity | null
  tier?: string
  architecture?: boolean
}

export interface GroupNodeData extends Record<string, unknown> {
  type: GroupType
  label: string
  color: ElementColor
  tier?: string
  frame?: boolean
}

export interface AnnotationNodeData extends Record<string, unknown> {
  annotation: GraphAnnotation
  readOnly?: boolean
  selected?: boolean
}

export interface FlowEdgeData extends Record<string, unknown> {
  async: boolean
  protocol: string
  route?: AnnotationPoint[]
  label?: string
}

export type ArchFlowNode = Node<ArchNodeData, "arch">
export type DiagramFlowNode = Node<ArchNodeData, "diagram">
export type GroupFlowNode = Node<GroupNodeData, "groupNode">
export type AnnotationFlowNode = Node<AnnotationNodeData, "annotation">
export type FlowNode = ArchFlowNode | DiagramFlowNode | GroupFlowNode | AnnotationFlowNode
export type FlowEdge = Edge<FlowEdgeData>

export const snap = (value: number) => Math.round(value / GRID) * GRID

function groupDepth(groupId: string, groups: Map<string, { parentId?: string }>) {
  let depth = 0
  let current = groups.get(groupId)
  const seen = new Set<string>()
  while (current?.parentId && !seen.has(current.parentId)) {
    seen.add(current.parentId)
    depth += 1
    current = groups.get(current.parentId)
  }
  return depth
}

export function toFlow(
  graph: Graph,
  options: {
    highlight?: { ids: string[]; severity: Severity } | null
    readOnly?: boolean
  } = {},
): { nodes: FlowNode[]; edges: FlowEdge[] } {
  const groupMap = new Map(graph.groups.map((group) => [group.id, group]))
  const highlight = options.highlight
  const highlighted = new Set(highlight?.ids ?? [])
  const draggable = !options.readOnly

  const orderedGroups = [...graph.groups].sort(
    (a, b) => groupDepth(a.id, groupMap) - groupDepth(b.id, groupMap),
  )

  const groupNodes: GroupFlowNode[] = orderedGroups.map((group) => {
    const parent =
      group.parentId && groupMap.has(group.parentId)
        ? groupMap.get(group.parentId)
        : undefined
    return {
      id: group.id,
      type: "groupNode",
      position: parent
        ? {
            x: group.position.x - parent.position.x,
            y: group.position.y - parent.position.y,
          }
        : group.position,
      data: {
        type: group.type,
        label: group.label,
        color: group.color ?? GROUP_DEFAULT_COLOR,
        tier: group.tier,
        frame: group.role === "frame",
      },
      parentId: parent?.id,
      style: { width: group.size.width, height: group.size.height },
      zIndex: -1,
      draggable,
      selectable: true,
      connectable: false,
      className: "group-flow-node",
    }
  })

  const isArchitecture = graph.diagram?.type === "architecture"
  const nodeTier = (node: GraphNode) => {
    const group = node.parentId ? groupMap.get(node.parentId) : undefined
    return group?.tier
  }
  const nodeNodes: (ArchFlowNode | DiagramFlowNode)[] = graph.nodes.map((node) => {
    const parent =
      node.parentId && groupMap.has(node.parentId)
        ? groupMap.get(node.parentId)
        : undefined
    const position = parent
      ? { x: node.position.x - parent.position.x, y: node.position.y - parent.position.y }
      : node.position
    const data: ArchNodeData = {
      kind: node.kind,
      label: node.label,
      detail: node.detail,
      icon: node.icon,
      technology: node.props.technology,
      color: nodeColor(node),
      props: node.props,
      highlight: highlighted.has(node.id) ? (highlight?.severity ?? null) : null,
      tier: nodeTier(node),
      architecture: isArchitecture,
    }
    if (isFlowNodeKind(node.kind)) {
      const size = sizeForGraphNode(node, graph.diagram?.type)
      return {
        id: node.id,
        type: "diagram",
        position,
        data,
        parentId: parent?.id,
        style: { width: size.width, height: size.height },
        draggable,
        selectable: true,
        zIndex: 1,
      }
    }
    return {
      id: node.id,
      type: "arch",
      position,
      data,
      parentId: parent?.id,
      draggable,
      selectable: true,
    }
  })

  const annotationNodes: AnnotationFlowNode[] = (graph.annotations ?? []).map(
    (annotation) => ({
      id: annotation.id,
      type: "annotation",
      position: annotation.position,
      data: { annotation, readOnly: options.readOnly },
      style: {
        width: Math.max(8, annotation.size.width),
        height: Math.max(8, annotation.size.height),
      },
      draggable: annotation.kind === "breakdown" ? false : draggable,
      selectable: true,
      connectable: false,
      zIndex:
        annotation.kind === "breakdown"
          ? 2
          : annotation.kind === "section"
            ? -3
            : annotation.kind === "line" ||
                annotation.kind === "arrow" ||
                annotation.kind === "freehand"
              ? -1
              : 1,
      className:
        annotation.kind === "breakdown"
          ? "annotation-flow-node annotation-breakdown-flow"
          : "annotation-flow-node",
    }),
  )

  const edges: FlowEdge[] = graph.edges.map((edge) => {
    const freeform = Boolean(edge.freeform)
    const hasDiagramRoute = Boolean(edge.routing && edge.routing.length >= 2)
    const color = edge.color
      ? ELEMENT_COLOR_HEX[edge.color]
      : freeform
        ? "#c9ced8"
        : "#8b93a1"
    const dash = freeform
      ? edge.strokeStyle === "dashed"
        ? "6 4"
        : edge.strokeStyle === "dotted"
          ? "2 4"
          : undefined
      : edge.async
        ? "6 4"
        : edge.strokeStyle === "dashed"
          ? "6 4"
          : edge.strokeStyle === "dotted"
            ? "2 4"
            : undefined
    return {
      id: edge.id,
      source: edge.source,
      target: edge.target,
      sourceHandle: edge.sourceHandle,
      targetHandle: edge.targetHandle,
      type: hasDiagramRoute ? "diagram" : freeform ? "straight" : "smoothstep",
      ...(hasDiagramRoute ? {} : { label: edge.label }),
      data: {
        async: edge.async,
        protocol: edge.protocol,
        route: edge.routing,
        label: edge.label,
      },
      reconnectable: true,
      interactionWidth: 20,
      markerEnd:
        edge.arrowEnd === false
          ? undefined
          : {
              type: MarkerType.ArrowClosed,
              width: freeform ? 12 : 14,
              height: freeform ? 12 : 14,
              color: hasDiagramRoute ? "#8b93a1" : color,
            },
      style: {
        ...(dash ? { strokeDasharray: dash } : {}),
        ...(freeform ? { stroke: color, strokeWidth: 1.5 } : {}),
        ...(hasDiagramRoute && edge.async ? { strokeDasharray: "6 4" } : {}),
      },
      ...(hasDiagramRoute
        ? {}
        : {
            labelStyle: {
              fill: "#d7dbe2",
              fontSize: 11,
              fontWeight: 400,
              fontFamily: "inherit",
            },
            labelBgStyle: { fill: "#131417", stroke: "none" },
            labelBgPadding: [5, 2] as [number, number],
            labelBgBorderRadius: 4,
          }),
    }
  })

  return { nodes: [...groupNodes, ...annotationNodes, ...nodeNodes], edges }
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
  return (CATALOG[kind] ?? { label: kind }).label
}
