import { Graph as DagreGraph, layout as dagreLayout } from "@dagrejs/dagre"

import { CATALOG, nodeColor } from "@/lib/graph/catalog"
import { createEdge, createGroup, createNode } from "@/lib/graph/factory"
import { snap } from "@/lib/graph/flow-adapter"
import { layoutBounds, layoutGraph } from "@/lib/graph/layout"
import {
  SCHEMA_VERSION,
  type AnnotationKind,
  type EdgeProtocol,
  type ElementColor,
  type Graph,
  type GraphAnnotation,
  type GroupType,
  type NodeKind,
} from "@/lib/graph/schema"

function blankGraph(annotations: GraphAnnotation[] = [], document?: string): Graph {
  return {
    schemaVersion: SCHEMA_VERSION,
    nodes: [],
    groups: [],
    edges: [],
    annotations,
    document,
  }
}

function arrowAnnotation(
  id: string,
  start: { x: number; y: number },
  end: { x: number; y: number },
  options: { label?: string; color?: ElementColor; dashed?: boolean } = {},
): GraphAnnotation {
  const minX = Math.min(start.x, end.x)
  const minY = Math.min(start.y, end.y)
  const rawWidth = Math.abs(end.x - start.x)
  const rawHeight = Math.abs(end.y - start.y)
  const width = Math.max(16, snap(rawWidth))
  const height = Math.max(16, snap(rawHeight))
  const offsetX = (width - rawWidth) / 2
  const offsetY = (height - rawHeight) / 2
  return {
    id,
    kind: "arrow",
    position: { x: snap(minX - offsetX), y: snap(minY - offsetY) },
    size: { width, height },
    points: [
      { x: start.x - minX + offsetX, y: start.y - minY + offsetY },
      { x: end.x - minX + offsetX, y: end.y - minY + offsetY },
    ],
    text: options.label,
    color: options.color ?? "white",
    strokeStyle: options.dashed ? "dashed" : "solid",
  }
}

export interface FlowNodeSpec {
  id: string
  label: string
  shape?: AnnotationKind | "start"
  group?: string
  color?: ElementColor
  width?: number
  height?: number
}

export interface FlowEdgeSpec {
  from: string
  to: string
  label?: string
  color?: ElementColor
  dashed?: boolean
}

export interface FlowGroupSpec {
  id: string
  label: string
  color?: ElementColor
}

export interface FlowchartSpec {
  title: string
  groups?: FlowGroupSpec[]
  nodes: FlowNodeSpec[]
  edges: FlowEdgeSpec[]
}

function defaultShapeSize(shape: AnnotationKind | "start") {
  if (shape === "diamond") return { width: 160, height: 96 }
  if (shape === "ellipse" || shape === "cylinder") return { width: 160, height: 72 }
  return { width: 176, height: 72 }
}

/** Builds a freeform flowchart/diagram with dagre layout and arrow annotations. */
export function buildFlowchart(spec: FlowchartSpec): Graph {
  const graph = new DagreGraph()
  graph.setGraph({ rankdir: "LR", nodesep: 56, ranksep: 96, marginx: 0, marginy: 0 })
  graph.setDefaultEdgeLabel(() => ({}))

  const sizeById = new Map<string, { width: number; height: number }>()
  for (const node of spec.nodes) {
    const size = {
      width: node.width ?? defaultShapeSize(node.shape ?? "rectangle").width,
      height: node.height ?? defaultShapeSize(node.shape ?? "rectangle").height,
    }
    sizeById.set(node.id, size)
    graph.setNode(node.id, size)
  }
  const edgeSet = new Set<string>()
  for (const edge of spec.edges) {
    const key = `${edge.from}->${edge.to}`
    if (edgeSet.has(key) || !sizeById.has(edge.from) || !sizeById.has(edge.to)) continue
    edgeSet.add(key)
    graph.setEdge(edge.from, edge.to)
  }
  dagreLayout(graph)

  const rawPositions = new Map<string, { x: number; y: number }>()
  let minX = Number.POSITIVE_INFINITY
  let minY = Number.POSITIVE_INFINITY
  for (const node of spec.nodes) {
    const point = graph.node(node.id) as { x: number; y: number }
    const size = sizeById.get(node.id)!
    const x = point.x - size.width / 2
    const y = point.y - size.height / 2
    rawPositions.set(node.id, { x, y })
    minX = Math.min(minX, x)
    minY = Math.min(minY, y)
  }
  if (!Number.isFinite(minX)) minX = 0
  if (!Number.isFinite(minY)) minY = 0

  const positions = new Map<string, { x: number; y: number }>()
  for (const node of spec.nodes) {
    const raw = rawPositions.get(node.id)!
    positions.set(node.id, {
      x: snap(raw.x - minX + 80),
      y: snap(raw.y - minY + 80),
    })
  }

  const annotations: GraphAnnotation[] = []
  const groupPadding = 32
  const groupTop = 48
  for (const group of spec.groups ?? []) {
    const members = spec.nodes.filter((node) => node.group === group.id)
    if (members.length === 0) continue
    const boxes = members.map((member) => {
      const point = positions.get(member.id)!
      const size = sizeById.get(member.id)!
      return { x: point.x, y: point.y, width: size.width, height: size.height }
    })
    const x = Math.min(...boxes.map((box) => box.x)) - groupPadding
    const y = Math.min(...boxes.map((box) => box.y)) - groupTop
    const right = Math.max(...boxes.map((box) => box.x + box.width)) + groupPadding
    const bottom = Math.max(...boxes.map((box) => box.y + box.height)) + groupPadding
    annotations.push({
      id: `section-${group.id}`,
      kind: "section",
      position: { x: snap(x), y: snap(y) },
      size: { width: snap(Math.max(160, right - x)), height: snap(Math.max(128, bottom - y)) },
      text: group.label,
      color: group.color ?? "white",
    })
  }

  for (const edge of spec.edges) {
    const sourcePos = positions.get(edge.from)
    const targetPos = positions.get(edge.to)
    if (!sourcePos || !targetPos) continue
    const sourceSize = sizeById.get(edge.from)!
    const targetSize = sizeById.get(edge.to)!
    const sourceCenter = {
      x: sourcePos.x + sourceSize.width / 2,
      y: sourcePos.y + sourceSize.height / 2,
    }
    const targetCenter = {
      x: targetPos.x + targetSize.width / 2,
      y: targetPos.y + targetSize.height / 2,
    }
    const forward = targetCenter.x >= sourceCenter.x
    const start = {
      x: forward ? sourcePos.x + sourceSize.width : sourcePos.x,
      y: sourceCenter.y,
    }
    const end = {
      x: forward ? targetPos.x : targetPos.x + targetSize.width,
      y: targetCenter.y,
    }
    annotations.push(
      arrowAnnotation(`arrow-${edge.from}-${edge.to}`, start, end, {
        label: edge.label,
        color: edge.color ?? "white",
        dashed: edge.dashed,
      }),
    )
  }

  for (const node of spec.nodes) {
    const point = positions.get(node.id)!
    const size = sizeById.get(node.id)!
    const shape: AnnotationKind =
      node.shape === "start" ? "ellipse" : (node.shape ?? "rectangle")
    annotations.push({
      id: `shape-${node.id}`,
      kind: shape,
      position: point,
      size,
      text: node.label,
      color: node.color ?? "white",
    })
  }

  return blankGraph(annotations, `# ${spec.title}\n`)
}

export interface ErdColumn {
  name: string
  type: string
  key?: string
}

export interface ErdTable {
  id: string
  name: string
  columns: ErdColumn[]
  color?: ElementColor
}

export interface ErdRelation {
  from: string
  to: string
  label?: string
}

export interface ErdiSpec {
  title: string
  tables: ErdTable[]
  relations: ErdRelation[]
}

/** Builds an entity-relationship diagram with entity table annotations. */
export function buildErd(spec: ErdiSpec): Graph {
  const graph = new DagreGraph()
  graph.setGraph({ rankdir: "LR", nodesep: 56, ranksep: 128, marginx: 0, marginy: 0 })
  graph.setDefaultEdgeLabel(() => ({}))

  const sizeById = new Map<string, { width: number; height: number }>()
  for (const table of spec.tables) {
    const width = 232
    const height = 44 + table.columns.length * 24 + 8
    sizeById.set(table.id, { width, height })
    graph.setNode(table.id, { width, height })
  }
  const edgeSet = new Set<string>()
  for (const relation of spec.relations) {
    const key = `${relation.from}->${relation.to}`
    if (edgeSet.has(key) || !sizeById.has(relation.from) || !sizeById.has(relation.to)) continue
    edgeSet.add(key)
    graph.setEdge(relation.from, relation.to)
  }
  dagreLayout(graph)

  const rawPositions = new Map<string, { x: number; y: number }>()
  let minX = Number.POSITIVE_INFINITY
  let minY = Number.POSITIVE_INFINITY
  for (const table of spec.tables) {
    const point = graph.node(table.id) as { x: number; y: number }
    const size = sizeById.get(table.id)!
    const x = point.x - size.width / 2
    const y = point.y - size.height / 2
    rawPositions.set(table.id, { x, y })
    minX = Math.min(minX, x)
    minY = Math.min(minY, y)
  }
  if (!Number.isFinite(minX)) minX = 0
  if (!Number.isFinite(minY)) minY = 0

  const positions = new Map<string, { x: number; y: number }>()
  for (const table of spec.tables) {
    const raw = rawPositions.get(table.id)!
    positions.set(table.id, {
      x: snap(raw.x - minX + 64),
      y: snap(raw.y - minY + 64),
    })
  }

  const annotations: GraphAnnotation[] = []
  for (const relation of spec.relations) {
    const sourcePos = positions.get(relation.from)
    const targetPos = positions.get(relation.to)
    if (!sourcePos || !targetPos) continue
    const sourceSize = sizeById.get(relation.from)!
    const targetSize = sizeById.get(relation.to)!
    const sourceCenter = {
      x: sourcePos.x + sourceSize.width / 2,
      y: sourcePos.y + sourceSize.height / 2,
    }
    const targetCenter = {
      x: targetPos.x + targetSize.width / 2,
      y: targetPos.y + targetSize.height / 2,
    }
    const forward = targetCenter.x >= sourceCenter.x
    annotations.push(
      arrowAnnotation(
        `relation-${relation.from}-${relation.to}`,
        {
          x: forward ? sourcePos.x + sourceSize.width : sourcePos.x,
          y: sourceCenter.y,
        },
        {
          x: forward ? targetPos.x : targetPos.x + targetSize.width,
          y: targetCenter.y,
        },
        { label: relation.label, color: "white" },
      ),
    )
  }
  for (const table of spec.tables) {
    const point = positions.get(table.id)!
    const size = sizeById.get(table.id)!
    annotations.push({
      id: `table-${table.id}`,
      kind: "table",
      position: point,
      size,
      text: table.name,
      color: table.color ?? "white",
      columns: table.columns,
    })
  }

  return blankGraph(annotations, `# ${spec.title}\n`)
}

export interface SequenceParticipant {
  id: string
  label: string
  color?: ElementColor
}

export interface SequenceMessage {
  from: string
  to: string
  label: string
  dashed?: boolean
  color?: ElementColor
}

export interface SequenceSpec {
  title: string
  participants: SequenceParticipant[]
  messages: SequenceMessage[]
}

/** Builds a sequence diagram from participants and ordered messages. */
export function buildSequence(spec: SequenceSpec): Graph {
  const spacing = 224
  const top = 64
  const lifelineTop = top + 64
  const messageStart = lifelineTop + 56
  const messageGap = 56
  const lifelineBottom = messageStart + spec.messages.length * messageGap + 32
  const participantX = new Map<string, number>()
  spec.participants.forEach((participant, index) => {
    participantX.set(participant.id, 64 + index * spacing)
  })

  const annotations: GraphAnnotation[] = []
  for (const participant of spec.participants) {
    const x = participantX.get(participant.id)!
    annotations.push({
      id: `participant-${participant.id}`,
      kind: "rectangle",
      position: { x: snap(x), y: snap(top) },
      size: { width: 176, height: 64 },
      text: participant.label,
      color: participant.color ?? "blue",
    })
    const centerX = x + 88
    const height = lifelineBottom - lifelineTop
    annotations.push({
      id: `lifeline-${participant.id}`,
      kind: "line",
      position: { x: snap(centerX), y: snap(lifelineTop) },
      size: { width: 16, height: snap(height) },
      points: [
        { x: 8, y: 0 },
        { x: 8, y: height },
      ],
      color: "white",
      strokeStyle: "dashed",
    })
  }
  spec.messages.forEach((message, index) => {
    const fromX = (participantX.get(message.from) ?? 0) + 88
    const toX = (participantX.get(message.to) ?? 0) + 88
    const y = messageStart + index * messageGap
    annotations.push(
      arrowAnnotation(
        `message-${index}`,
        { x: fromX, y },
        { x: toX, y },
        {
          label: message.label,
          color: message.color ?? "blue",
          dashed: message.dashed,
        },
      ),
    )
  })

  return blankGraph(annotations, `# ${spec.title}\n`)
}

export interface ArchitectureNodeSpec {
  id: string
  kind: NodeKind
  label: string
  parentId?: string
  color?: ElementColor
  technology?: string
  replicas?: number
  authRequired?: boolean
  backupEnabled?: boolean
}

export interface ArchitectureGroupSpec {
  id: string
  type?: GroupType
  label: string
  parentId?: string
  color?: ElementColor
}

export interface ArchitectureEdgeSpec {
  from: string
  to: string
  protocol?: EdgeProtocol
  async?: boolean
  label?: string
}

export interface ArchitectureSpec {
  title: string
  groups?: ArchitectureGroupSpec[]
  nodes: ArchitectureNodeSpec[]
  edges: ArchitectureEdgeSpec[]
}

/** Builds a typed architecture graph, lays it out and normalises its bounds. */
export function buildArchitecture(spec: ArchitectureSpec): Graph {
  const groups = (spec.groups ?? []).map((group) =>
    createGroup(group.type ?? "container", { x: 0, y: 0 }, {
      id: group.id,
      label: group.label,
      parentId: group.parentId,
      color: group.color,
      size: { width: 480, height: 320 },
    }),
  )
  const nodes = spec.nodes.map((node) =>
    createNode(node.kind, { x: 0, y: 0 }, {
      id: node.id,
      label: node.label,
      parentId: node.parentId,
      color: node.color ?? nodeColor({ kind: node.kind }),
      props: {
        ...CATALOG[node.kind].defaultProps,
        ...(node.technology ? { technology: node.technology } : {}),
        ...(node.replicas ? { replicas: node.replicas } : {}),
        ...(node.authRequired !== undefined ? { authRequired: node.authRequired } : {}),
        ...(node.backupEnabled !== undefined ? { backupEnabled: node.backupEnabled } : {}),
      },
    }),
  )
  const edges = spec.edges.map((edge, index) =>
    createEdge(edge.from, edge.to, {
      id: `edge-${index + 1}`,
      protocol: edge.protocol ?? "https",
      async: edge.async ?? false,
      label: edge.label,
    }),
  )
  const laid = layoutGraph({
    schemaVersion: SCHEMA_VERSION,
    nodes,
    groups,
    edges,
    annotations: [],
    document: `# ${spec.title}\n`,
  })
  const bounds = layoutBounds(laid)
  const shiftX = -Math.min(0, bounds.x)
  const shiftY = -Math.min(0, bounds.y)
  return {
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
}
