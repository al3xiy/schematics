import { Graph as DagreGraph, layout as dagreLayout } from "@dagrejs/dagre"

import { NODE_HEIGHT, NODE_WIDTH, GRID } from "./flow-adapter"
import type { Graph, GraphGroup, GraphNode } from "./schema"

const GROUP_PADDING_X = 32
const GROUP_PADDING_Y = 48

function grid(value: number) {
  return Math.round(value / GRID) * GRID
}

interface Box {
  x: number
  y: number
  width: number
  height: number
}

function layoutGroupChildren(
  nodes: GraphNode[],
  edges: { source: string; target: string }[],
): { positions: Map<string, { x: number; y: number }>; width: number; height: number } {
  if (nodes.length === 0) {
    return { positions: new Map(), width: 320, height: 192 }
  }

  const graph = new DagreGraph()
  graph.setGraph({ rankdir: "LR", nodesep: 32, ranksep: 64, marginx: 0, marginy: 0 })
  graph.setDefaultEdgeLabel(() => ({}))

  for (const node of nodes) {
    graph.setNode(node.id, { width: NODE_WIDTH, height: NODE_HEIGHT })
  }

  const ids = new Set(nodes.map((node) => node.id))
  for (const edge of edges) {
    if (ids.has(edge.source) && ids.has(edge.target) && edge.source !== edge.target) {
      graph.setEdge(edge.source, edge.target)
    }
  }

  dagreLayout(graph)

  const positions = new Map<string, { x: number; y: number }>()
  let maxX = 0
  let maxY = 0
  for (const node of nodes) {
    const point = graph.node(node.id) as { x: number; y: number }
    const x = point.x - NODE_WIDTH / 2
    const y = point.y - NODE_HEIGHT / 2
    positions.set(node.id, { x, y })
    maxX = Math.max(maxX, x + NODE_WIDTH)
    maxY = Math.max(maxY, y + NODE_HEIGHT)
  }

  return {
    positions,
    width: Math.max(320, grid(maxX + GROUP_PADDING_X * 2)),
    height: Math.max(192, grid(maxY + GROUP_PADDING_Y + GROUP_PADDING_X)),
  }
}

/**
 * Dagre left-to-right layout. Groups are laid out as nodes on the top level;
 * their children are laid out inside and the group is resized to its contents.
 * All returned positions are multiples of the 16px canvas grid.
 */
export function layoutGraph(graph: Graph): Graph {
  const groupByNode = new Map<string, string>()
  for (const node of graph.nodes) {
    if (node.parentId) groupByNode.set(node.id, node.parentId)
  }

  const groupsById = new Map(graph.groups.map((group) => [group.id, group]))
  const childLayouts = new Map<
    string,
    { positions: Map<string, { x: number; y: number }>; width: number; height: number }
  >()

  const resizedGroups: GraphGroup[] = graph.groups.map((group) => {
    const children = graph.nodes.filter((node) => node.parentId === group.id)
    const layout = layoutGroupChildren(
      children,
      graph.edges.filter(
        (edge) =>
          children.some((node) => node.id === edge.source) &&
          children.some((node) => node.id === edge.target),
      ),
    )
    childLayouts.set(group.id, layout)
    return { ...group, size: { width: layout.width, height: layout.height } }
  })

  const topLevelNodes = graph.nodes.filter((node) => !node.parentId)
  const topLevelIds = new Set<string>([
    ...topLevelNodes.map((node) => node.id),
    ...resizedGroups.map((group) => group.id),
  ])

  const graphLayout = new DagreGraph()
  graphLayout.setGraph({ rankdir: "LR", nodesep: 48, ranksep: 96, marginx: 0, marginy: 0 })
  graphLayout.setDefaultEdgeLabel(() => ({}))

  for (const node of topLevelNodes) {
    graphLayout.setNode(node.id, { width: NODE_WIDTH, height: NODE_HEIGHT })
  }
  for (const group of resizedGroups) {
    graphLayout.setNode(group.id, { width: group.size.width, height: group.size.height })
  }

  const seen = new Set<string>()
  for (const edge of graph.edges) {
    const source = groupByNode.get(edge.source) ?? edge.source
    const target = groupByNode.get(edge.target) ?? edge.target
    if (source === target || !topLevelIds.has(source) || !topLevelIds.has(target)) continue
    const key = `${source}->${target}`
    if (seen.has(key)) continue
    seen.add(key)
    graphLayout.setEdge(source, target)
  }

  dagreLayout(graphLayout)

  const topPositions = new Map<string, { x: number; y: number }>()
  for (const node of topLevelNodes) {
    const point = graphLayout.node(node.id) as { x: number; y: number }
    topPositions.set(node.id, {
      x: grid(point.x - NODE_WIDTH / 2),
      y: grid(point.y - NODE_HEIGHT / 2),
    })
  }

  const groupPositions = new Map<string, { x: number; y: number }>()
  for (const group of resizedGroups) {
    const point = graphLayout.node(group.id) as { x: number; y: number }
    groupPositions.set(group.id, {
      x: grid(point.x - group.size.width / 2),
      y: grid(point.y - group.size.height / 2),
    })
  }

  const nodes: GraphNode[] = graph.nodes.map((node) => {
    if (!node.parentId) {
      return { ...node, position: topPositions.get(node.id) ?? node.position }
    }
    const group = groupsById.get(node.parentId)
    const groupPosition = groupPositions.get(node.parentId)
    const layout = childLayouts.get(node.parentId)
    const local = layout?.positions.get(node.id)
    if (!group || !groupPosition || !local) return node
    return {
      ...node,
      position: {
        x: grid(groupPosition.x + local.x + GROUP_PADDING_X),
        y: grid(groupPosition.y + local.y + GROUP_PADDING_Y),
      },
    }
  })

  const groups = resizedGroups.map((group) => ({
    ...group,
    position: groupPositions.get(group.id) ?? group.position,
  }))

  return { ...graph, nodes, groups }
}

export function layoutBounds(graph: Graph): Box {
  const boxes: Box[] = []
  for (const group of graph.groups) {
    boxes.push({ ...group.position, ...group.size })
  }
  for (const node of graph.nodes) {
    if (node.parentId) continue
    boxes.push({ ...node.position, width: NODE_WIDTH, height: NODE_HEIGHT })
  }
  if (boxes.length === 0) return { x: 0, y: 0, width: 1200, height: 800 }
  const minX = Math.min(...boxes.map((box) => box.x))
  const minY = Math.min(...boxes.map((box) => box.y))
  const maxX = Math.max(...boxes.map((box) => box.x + box.width))
  const maxY = Math.max(...boxes.map((box) => box.y + box.height))
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY }
}
