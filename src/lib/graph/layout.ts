import { Graph as DagreGraph, layout as dagreLayout } from "@dagrejs/dagre"

import { sizeForGraphNode } from "@/lib/diagram/sizing"
import { NODE_HEIGHT, NODE_WIDTH, GRID } from "./flow-adapter"
import type { Graph, GraphGroup, GraphNode } from "./schema"

const GROUP_PADDING_X = 32
const GROUP_PADDING_TOP = 48
const GROUP_PADDING_BOTTOM = 32
const MIN_GROUP_WIDTH = 320
const MIN_GROUP_HEIGHT = 192

function grid(value: number) {
  return Math.round(value / GRID) * GRID
}

interface Box {
  x: number
  y: number
  width: number
  height: number
}

interface Entity {
  id: string
  width: number
  height: number
}

interface ContainerLayout {
  width: number
  height: number
  /** Positions relative to the container's top-left corner. */
  positions: Map<string, { x: number; y: number }>
}

/** Returns the direct child entity of `containerId` that owns `nodeId`. */
function directEntityForNode(
  nodeId: string,
  containerId: string | null,
  nodeById: Map<string, GraphNode>,
  groupById: Map<string, GraphGroup>,
): string | null {
  const node = nodeById.get(nodeId)
  if (!node) return null
  if (!node.parentId) return containerId === null ? node.id : null
  if ((node.parentId ?? null) === containerId) return node.id

  let group = groupById.get(node.parentId)
  const seen = new Set<string>()
  while (group && !seen.has(group.id)) {
    seen.add(group.id)
    const parentId = group.parentId && groupById.has(group.parentId) ? group.parentId : null
    if (parentId === containerId) return group.id
    if (!parentId) return null
    group = groupById.get(parentId)
  }
  return null
}

function layoutEntities(
  entities: Entity[],
  edges: { source: string; target: string }[],
  options: { nodesep: number; ranksep: number },
): { positions: Map<string, { x: number; y: number }>; width: number; height: number } {
  if (entities.length === 0) {
    return { positions: new Map(), width: MIN_GROUP_WIDTH, height: MIN_GROUP_HEIGHT }
  }

  const graph = new DagreGraph()
  graph.setGraph({
    rankdir: "LR",
    nodesep: options.nodesep,
    ranksep: options.ranksep,
    marginx: 0,
    marginy: 0,
  })
  graph.setDefaultEdgeLabel(() => ({}))

  const entityIds = new Set<string>()
  for (const entity of entities) {
    graph.setNode(entity.id, { width: entity.width, height: entity.height })
    entityIds.add(entity.id)
  }

  const seen = new Set<string>()
  for (const edge of edges) {
    if (edge.source === edge.target) continue
    if (!entityIds.has(edge.source) || !entityIds.has(edge.target)) continue
    const key = `${edge.source}->${edge.target}`
    if (seen.has(key)) continue
    seen.add(key)
    graph.setEdge(edge.source, edge.target)
  }

  dagreLayout(graph)

  const raw = new Map<string, { x: number; y: number }>()
  let minX = Number.POSITIVE_INFINITY
  let minY = Number.POSITIVE_INFINITY
  for (const entity of entities) {
    const point = graph.node(entity.id) as { x: number; y: number }
    const x = point.x - entity.width / 2
    const y = point.y - entity.height / 2
    raw.set(entity.id, { x, y })
    minX = Math.min(minX, x)
    minY = Math.min(minY, y)
  }
  if (!Number.isFinite(minX)) minX = 0
  if (!Number.isFinite(minY)) minY = 0

  const positions = new Map<string, { x: number; y: number }>()
  let maxX = 0
  let maxY = 0
  for (const entity of entities) {
    const point = raw.get(entity.id) ?? { x: 0, y: 0 }
    const x = point.x - minX
    const y = point.y - minY
    positions.set(entity.id, { x, y })
    maxX = Math.max(maxX, x + entity.width)
    maxY = Math.max(maxY, y + entity.height)
  }

  return {
    positions,
    width: Math.max(MIN_GROUP_WIDTH, grid(maxX)),
    height: Math.max(MIN_GROUP_HEIGHT, grid(maxY)),
  }
}

/**
 * Dagre left-to-right layout. Groups can nest via `parentId`; each group is
 * laid out as a container around its direct child nodes and child groups.
 * All returned positions are multiples of the 16px canvas grid.
 */
export function layoutGraph(graph: Graph): Graph {
  const nodeById = new Map(graph.nodes.map((node) => [node.id, node]))
  const groupById = new Map(graph.groups.map((group) => [group.id, group]))

  // Strip invalid or cyclic parent references first.
  for (const group of graph.groups) {
    if (!group.parentId) continue
    if (group.parentId === group.id || !groupById.has(group.parentId)) {
      groupById.set(group.id, { ...group, parentId: undefined })
    }
  }
  for (const group of graph.groups) {
    let parentId = groupById.get(group.id)?.parentId
    const seen = new Set<string>([group.id])
    while (parentId) {
      if (seen.has(parentId)) {
        groupById.set(group.id, { ...group, parentId: undefined })
        break
      }
      seen.add(parentId)
      parentId = groupById.get(parentId)?.parentId
    }
  }
  for (const node of graph.nodes) {
    if (node.parentId && !groupById.has(node.parentId)) {
      nodeById.set(node.id, { ...node, parentId: undefined })
    }
  }

  const containerLayouts = new Map<string, ContainerLayout>()
  const visiting = new Set<string>()

  const layoutContainer = (containerId: string): ContainerLayout => {
    const cached = containerLayouts.get(containerId)
    if (cached) return cached
    if (visiting.has(containerId)) {
      return { width: MIN_GROUP_WIDTH, height: MIN_GROUP_HEIGHT, positions: new Map() }
    }
    visiting.add(containerId)

    const childNodes = graph.nodes.filter(
      (node) => (nodeById.get(node.id)?.parentId ?? null) === containerId,
    )
    const childGroups = graph.groups.filter(
      (group) => (groupById.get(group.id)?.parentId ?? null) === containerId,
    )

    const entities: Entity[] = []
    const directIds = new Set<string>()

    for (const node of childNodes) {
      entities.push({ id: node.id, width: NODE_WIDTH, height: NODE_HEIGHT })
      directIds.add(node.id)
    }
    for (const group of childGroups) {
      const layout = layoutContainer(group.id)
      entities.push({ id: group.id, width: layout.width, height: layout.height })
      directIds.add(group.id)
    }

    const mappedEdges: { source: string; target: string }[] = []
    for (const edge of graph.edges) {
      const source = directEntityForNode(edge.source, containerId, nodeById, groupById)
      const target = directEntityForNode(edge.target, containerId, nodeById, groupById)
      if (!source || !target || !directIds.has(source) || !directIds.has(target)) continue
      mappedEdges.push({ source, target })
    }

    const inner = layoutEntities(entities, mappedEdges, { nodesep: 32, ranksep: 64 })
    const positions = new Map<string, { x: number; y: number }>()
    for (const entity of entities) {
      const point = inner.positions.get(entity.id) ?? { x: 0, y: 0 }
      positions.set(entity.id, {
        x: point.x + GROUP_PADDING_X,
        y: point.y + GROUP_PADDING_TOP,
      })
    }

    const layout: ContainerLayout = {
      width: Math.max(320, grid(inner.width + GROUP_PADDING_X * 2)),
      height: Math.max(192, grid(inner.height + GROUP_PADDING_TOP + GROUP_PADDING_BOTTOM)),
      positions,
    }
    containerLayouts.set(containerId, layout)
    visiting.delete(containerId)
    return layout
  }

  const rootNodes = graph.nodes.filter((node) => !(nodeById.get(node.id)?.parentId))
  const rootGroups = graph.groups.filter((group) => !(groupById.get(group.id)?.parentId))

  const rootEntities: Entity[] = []
  for (const node of rootNodes) {
    rootEntities.push({ id: node.id, width: NODE_WIDTH, height: NODE_HEIGHT })
  }
  const groupSizes = new Map<string, { width: number; height: number }>()
  for (const group of graph.groups) {
    const layout = layoutContainer(group.id)
    groupSizes.set(group.id, { width: layout.width, height: layout.height })
  }
  for (const group of rootGroups) {
    const size = groupSizes.get(group.id) ?? {
      width: MIN_GROUP_WIDTH,
      height: MIN_GROUP_HEIGHT,
    }
    rootEntities.push({ id: group.id, width: size.width, height: size.height })
  }

  const rootIds = new Set(rootEntities.map((entity) => entity.id))
  const rootEdges: { source: string; target: string }[] = []
  for (const edge of graph.edges) {
    const source = directEntityForNode(edge.source, null, nodeById, groupById)
    const target = directEntityForNode(edge.target, null, nodeById, groupById)
    if (!source || !target || !rootIds.has(source) || !rootIds.has(target)) continue
    rootEdges.push({ source, target })
  }

  const rootLayout = layoutEntities(rootEntities, rootEdges, { nodesep: 48, ranksep: 96 })

  const absoluteEntity = new Map<string, { x: number; y: number }>()
  for (const entity of rootEntities) {
    const point = rootLayout.positions.get(entity.id) ?? { x: 0, y: 0 }
    absoluteEntity.set(entity.id, { x: grid(point.x), y: grid(point.y) })
  }

  const placeGroup = (groupId: string, absolute: { x: number; y: number }) => {
    absoluteEntity.set(groupId, absolute)
    const layout = containerLayouts.get(groupId)
    if (!layout) return
    const directGroups = graph.groups.filter(
      (group) => (groupById.get(group.id)?.parentId ?? null) === groupId,
    )
    const directNodes = graph.nodes.filter(
      (node) => (nodeById.get(node.id)?.parentId ?? null) === groupId,
    )
    for (const node of directNodes) {
      const local = layout.positions.get(node.id)
      if (!local) continue
      absoluteEntity.set(node.id, {
        x: grid(absolute.x + local.x),
        y: grid(absolute.y + local.y),
      })
    }
    for (const group of directGroups) {
      const local = layout.positions.get(group.id)
      if (!local) continue
      const absoluteGroup = {
        x: grid(absolute.x + local.x),
        y: grid(absolute.y + local.y),
      }
      absoluteEntity.set(group.id, absoluteGroup)
      placeGroup(group.id, absoluteGroup)
    }
  }

  for (const group of rootGroups) {
    const position = absoluteEntity.get(group.id) ?? group.position
    placeGroup(group.id, position)
  }

  const nodes: GraphNode[] = graph.nodes.map((node) => {
    const clean = nodeById.get(node.id) ?? node
    return {
      ...clean,
      position: absoluteEntity.get(clean.id) ?? clean.position,
    }
  })

  const groups: GraphGroup[] = graph.groups.map((group) => {
    const clean = groupById.get(group.id) ?? group
    return {
      ...clean,
      size: groupSizes.get(clean.id) ?? clean.size,
      position: absoluteEntity.get(clean.id) ?? clean.position,
    }
  })

  return { ...graph, nodes, groups }
}

export function layoutBounds(graph: Graph): Box {
  const boxes: Box[] = []
  for (const group of graph.groups) {
    boxes.push({ ...group.position, ...group.size })
  }
  for (const node of graph.nodes) {
    if (node.parentId) continue
    const size = sizeForGraphNode(node, graph.diagram?.type)
    boxes.push({ ...node.position, ...size })
  }
  if (boxes.length === 0) return { x: 0, y: 0, width: 1200, height: 800 }
  const minX = Math.min(...boxes.map((box) => box.x))
  const minY = Math.min(...boxes.map((box) => box.y))
  const maxX = Math.max(...boxes.map((box) => box.x + box.width))
  const maxY = Math.max(...boxes.map((box) => box.y + box.height))
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY }
}
