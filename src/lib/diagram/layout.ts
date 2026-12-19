import ELK from "elkjs/lib/elk.bundled.js"
import type { ElkExtendedEdge, ElkNode, ElkPoint } from "elkjs/lib/elk-api"

import type { Diagram, DiagramGroup, DiagramNode, Tier } from "./schema"
import {
  sizeForArchitectureActor,
  sizeForArchitectureNode,
  sizeForDiagramNode,
} from "./sizing"

const elk = new ELK()

export interface Box {
  x: number
  y: number
  width: number
  height: number
}

export interface DiagramLayout {
  nodes: Record<string, Box>
  groups: Record<string, Box>
  /** Edge routes in absolute canvas coordinates, in the same order as `d.edges`. */
  edges: { points: ElkPoint[] }[]
  width: number
  height: number
  /** Outer frame around an architecture diagram. */
  frame?: Box
  /** Written breakdown block inside the architecture frame. */
  breakdown?: Box
  mode?: "architecture" | "serpentine" | "elk"
}

const round = (value: number) => Math.round(value * 100) / 100

const groupElkId = (id: string) => `g:${id}`
const nodeElkId = (id: string) => `n:${id}`

function buildNodeToElk(node: DiagramNode): ElkNode {
  const size = sizeForDiagramNode(node.kind, node.label, node.detail)
  return {
    id: nodeElkId(node.id),
    width: size.width,
    height: size.height,
  }
}

function buildGroupTree(group: DiagramGroup, d: Diagram): ElkNode {
  return {
    id: groupElkId(group.id),
    layoutOptions: { "elk.padding": "[top=44,left=20,bottom=20,right=20]" },
    children: [
      ...d.groups
        .filter((candidate) => candidate.parent === group.id)
        .map((child) => buildGroupTree(child, d)),
      ...d.nodes
        .filter((node) => node.group === group.id)
        .map(buildNodeToElk),
    ],
  }
}

function edgeContainerOffset(
  edge: ElkExtendedEdge,
  groups: Record<string, Box>,
): ElkPoint {
  if (!edge.container || !edge.container.startsWith("g:")) {
    return { x: 0, y: 0 }
  }
  const group = groups[edge.container.slice(2)]
  return group ? { x: group.x, y: group.y } : { x: 0, y: 0 }
}

async function layoutElk(d: Diagram): Promise<DiagramLayout> {
  const root: ElkNode = {
    id: "root",
    layoutOptions: {
      "elk.algorithm": "layered",
      "elk.direction": d.direction === "down" ? "DOWN" : "RIGHT",
      "elk.edgeRouting": "ORTHOGONAL",
      "elk.hierarchyHandling": "INCLUDE_CHILDREN",
      "elk.layered.spacing.nodeNodeBetweenLayers": "64",
      "elk.spacing.nodeNode": "40",
      "elk.spacing.edgeNode": "28",
      "elk.spacing.edgeEdge": "28",
      "elk.layered.considerModelOrder.strategy": "NODES_AND_EDGES",
    },
    children: [
      ...d.groups
        .filter((group) => !group.parent)
        .map((group) => buildGroupTree(group, d)),
      ...d.nodes
        .filter((node) => !node.group)
        .map((node) => buildNodeToElk(node)),
    ],
    edges: d.edges.map((edge, index) => ({
      id: `e${index}`,
      sources: [nodeElkId(edge.from)],
      targets: [nodeElkId(edge.to)],
      labels: edge.label
        ? [
            {
              text: edge.label,
              width: edge.label.length * 7 + 12,
              height: 18,
            },
          ]
        : [],
    })),
  }

  const result = await elk.layout(root)
  const nodes: Record<string, Box> = {}
  const groups: Record<string, Box> = {}

  const collect = (parent: ElkNode, offsetX: number, offsetY: number) => {
    for (const child of parent.children ?? []) {
      const x = offsetX + (child.x ?? 0)
      const y = offsetY + (child.y ?? 0)
      const width = child.width ?? 0
      const height = child.height ?? 0
      if (child.id.startsWith("g:")) {
        groups[child.id.slice(2)] = { x, y, width, height }
        collect(child, x, y)
      } else if (child.id.startsWith("n:")) {
        nodes[child.id.slice(2)] = { x, y, width, height }
      }
    }
  }
  collect(result, 0, 0)

  const edges = (result.edges ?? []).map((edge) => {
    const offset = edgeContainerOffset(edge, groups)
    const points: ElkPoint[] = []
    for (const section of edge.sections ?? []) {
      const sectionPoints = [
        section.startPoint,
        ...(section.bendPoints ?? []),
        section.endPoint,
      ]
      for (const point of sectionPoints) {
        const shifted = { x: point.x + offset.x, y: point.y + offset.y }
        const previous = points[points.length - 1]
        if (
          previous &&
          Math.abs(previous.x - shifted.x) < 0.01 &&
          Math.abs(previous.y - shifted.y) < 0.01
        ) {
          continue
        }
        points.push(shifted)
      }
    }
    return { points }
  })

  return {
    nodes,
    groups,
    edges,
    width: result.width ?? 0,
    height: result.height ?? 0,
    mode: "elk",
  }
}

/* ------------------------------------------------------------------ */
/* Flowchart serpentine layout                                         */
/* ------------------------------------------------------------------ */

const FLOW_MARGIN_X = 32
const FLOW_MARGIN_TOP = 24
const FLOW_MARGIN_BOTTOM = 24
const FLOW_ROW_GAP = 96
const FLOW_NODE_GAP = 64

function isAcyclic(d: Diagram) {
  const indegree = new Map(d.nodes.map((node) => [node.id, 0]))
  const next = new Map<string, string[]>()
  for (const edge of d.edges) {
    if (!indegree.has(edge.from) || !indegree.has(edge.to)) continue
    indegree.set(edge.to, (indegree.get(edge.to) ?? 0) + 1)
    next.set(edge.from, [...(next.get(edge.from) ?? []), edge.to])
  }
  const queue = d.nodes
    .filter((node) => (indegree.get(node.id) ?? 0) === 0)
    .map((node) => node.id)
  let visited = 0
  while (queue.length > 0) {
    const id = queue.shift()!
    visited += 1
    for (const target of next.get(id) ?? []) {
      const value = (indegree.get(target) ?? 1) - 1
      indegree.set(target, value)
      if (value === 0) queue.push(target)
    }
  }
  return visited === d.nodes.length
}

function shouldUseSerpentine(d: Diagram) {
  if (d.type !== "flowchart" || d.groups.length > 0) return false
  if (!isAcyclic(d)) return false
  const decisions = d.nodes.filter((node) => node.kind === "decision").length
  if (decisions > 2) return false
  const outCount = new Map<string, number>()
  for (const edge of d.edges) outCount.set(edge.from, (outCount.get(edge.from) ?? 0) + 1)
  return [...outCount.values()].every((count) => count <= 2)
}

function orderSerpentineNodes(d: Diagram): DiagramNode[] {
  const byId = new Map(d.nodes.map((node) => [node.id, node]))
  const nodeIndex = new Map(d.nodes.map((node, index) => [node.id, index]))
  const outgoing = new Map<string, typeof d.edges>()
  for (const edge of d.edges) {
    outgoing.set(edge.from, [...(outgoing.get(edge.from) ?? []), edge])
  }
  const start =
    d.nodes.find((node) => node.kind === "start") ??
    d.nodes.find(
      (node) => !d.edges.some((edge) => edge.to === node.id),
    ) ??
    d.nodes[0]

  const visited = new Set<string>()
  const order: DiagramNode[] = []
  const visit = (id: string) => {
    if (visited.has(id)) return
    visited.add(id)
    const node = byId.get(id)
    if (node) order.push(node)
    const candidates = (outgoing.get(id) ?? [])
      .map((edge) => ({ edge, node: byId.get(edge.to) }))
      .filter((item): item is { edge: Diagram["edges"][number]; node: DiagramNode } =>
        Boolean(item.node && !visited.has(item.node.id)),
      )
    candidates.sort((a, b) => {
      const score = (item: (typeof candidates)[number]) => {
        let value = 0
        if (item.node.kind === "failure" || item.node.kind === "end") value += 20
        if (item.edge.label?.toLowerCase() === "yes") value += 8
        if (item.edge.label?.toLowerCase() === "no") value -= 4
        value += nodeIndex.get(item.node.id) ?? 0
        return value
      }
      return score(a) - score(b)
    })
    for (const item of candidates) visit(item.node.id)
  }
  if (start) visit(start.id)

  for (const node of d.nodes) {
    if (visited.has(node.id)) continue
    visited.add(node.id)
    const targetEdge = d.edges.find(
      (edge) => edge.from === node.id && order.some((item) => item.id === edge.to),
    )
    if (targetEdge) {
      const targetIndex = order.findIndex((item) => item.id === targetEdge.to)
      order.splice(targetIndex, 0, node)
    } else {
      const sourceEdge = d.edges.find(
        (edge) => edge.to === node.id && order.some((item) => item.id === edge.from),
      )
      if (sourceEdge) {
        const sourceIndex = order.findIndex((item) => item.id === sourceEdge.from)
        order.splice(sourceIndex + 1, 0, node)
      } else {
        order.push(node)
      }
    }
  }
  return order
}

type Side = "left" | "right" | "top" | "bottom"

function sideAnchor(
  box: Box,
  side: Side,
  t: number,
): ElkPoint {
  switch (side) {
    case "left":
      return { x: box.x, y: box.y + box.height * t }
    case "right":
      return { x: box.x + box.width, y: box.y + box.height * t }
    case "top":
      return { x: box.x + box.width * t, y: box.y }
    case "bottom":
      return { x: box.x + box.width * t, y: box.y + box.height }
  }
}

function assignAnchors(
  d: Diagram,
  boxes: Record<string, Box>,
  sides: { sourceSide: Side; targetSide: Side }[],
) {
  const sourceGroups = new Map<string, { edgeIndex: number; otherY: number; otherX: number }[]>()
  const targetGroups = new Map<string, { edgeIndex: number; otherY: number; otherX: number }[]>()
  d.edges.forEach((edge, index) => {
    const sidesItem = sides[index]
    const source = boxes[edge.from]
    const target = boxes[edge.to]
    if (!source || !target) return
    const sourceKey = `${edge.from}:${sidesItem.sourceSide}`
    const targetKey = `${edge.to}:${sidesItem.targetSide}`
    sourceGroups.set(sourceKey, [
      ...(sourceGroups.get(sourceKey) ?? []),
      {
        edgeIndex: index,
        otherY: target.y + target.height / 2,
        otherX: target.x + target.width / 2,
      },
    ])
    targetGroups.set(targetKey, [
      ...(targetGroups.get(targetKey) ?? []),
      {
        edgeIndex: index,
        otherY: source.y + source.height / 2,
        otherX: source.x + source.width / 2,
      },
    ])
  })

  const sourceT = new Map<number, number>()
  const targetT = new Map<number, number>()
  const tValues = (count: number) => {
    if (count <= 1) return [0.5]
    if (count === 2) return [0.3, 0.7]
    if (count === 3) return [0.3, 0.5, 0.7]
    return Array.from(
      { length: count },
      (_, index) => 0.25 + (index / (count - 1)) * 0.5,
    )
  }
  const distribute = (
    map: Map<string, { edgeIndex: number; otherY: number; otherX: number }[]>,
    target: Map<number, number>,
    sideOf: (index: number) => Side,
  ) => {
    for (const entries of map.values()) {
      const side = sideOf(entries[0].edgeIndex)
      const sorted = [...entries].sort((a, b) =>
        side === "left" || side === "right" ? a.otherY - b.otherY : a.otherX - b.otherX,
      )
      const values = tValues(sorted.length)
      sorted.forEach((entry, index) => target.set(entry.edgeIndex, values[index]))
    }
  }
  distribute(sourceGroups, sourceT, (index) => sides[index].sourceSide)
  distribute(targetGroups, targetT, (index) => sides[index].targetSide)
  return { sourceT, targetT }
}

function layoutSerpentine(d: Diagram): DiagramLayout {
  const order = orderSerpentineNodes(d)
  const perRow = d.nodes.length > 12 ? 5 : 4
  const rows: DiagramNode[][] = []
  for (let index = 0; index < order.length; index += perRow) {
    rows.push(order.slice(index, index + perRow))
  }

  const sizeOf = (node: DiagramNode) =>
    sizeForDiagramNode(node.kind, node.label, node.detail)
  const rowWidths = rows.map((row) => {
    const widths = row.map((node) => sizeOf(node).width)
    return widths.reduce((sum, width) => sum + width, 0) + FLOW_NODE_GAP * (row.length - 1)
  })
  const maxRowWidth = Math.max(...rowWidths, 0)
  const rowBandHeight = Math.max(
    96,
    ...order.map((node) => sizeOf(node).height),
  )
  const totalRowsHeight =
    rows.length * rowBandHeight + Math.max(0, rows.length - 1) * FLOW_ROW_GAP
  const width = maxRowWidth + FLOW_MARGIN_X * 2
  const height = FLOW_MARGIN_TOP + totalRowsHeight + FLOW_MARGIN_BOTTOM

  const nodes: Record<string, Box> = {}
  const rowOf = new Map<string, number>()

  rows.forEach((row, rowIndex) => {
    const rowWidth = rowWidths[rowIndex]
    const startX = FLOW_MARGIN_X + (maxRowWidth - rowWidth) / 2
    const rowTop = FLOW_MARGIN_TOP + rowIndex * (rowBandHeight + FLOW_ROW_GAP)
    const ltr = rowIndex % 2 === 0
    let cursor = 0
    for (const node of row) {
      const size = sizeOf(node)
      let x: number
      if (ltr) {
        x = startX + cursor
        cursor += size.width + FLOW_NODE_GAP
      } else {
        cursor += size.width
        x = startX + rowWidth - cursor
        cursor += FLOW_NODE_GAP
      }
      const y = rowTop + (rowBandHeight - size.height) / 2
      nodes[node.id] = { x, y, width: size.width, height: size.height }
      rowOf.set(node.id, rowIndex)
    }
  })

  const sides = d.edges.map((edge) => {
    const source = nodes[edge.from]
    const target = nodes[edge.to]
    if (!source || !target) {
      return { sourceSide: "right" as Side, targetSide: "left" as Side }
    }
    const sourceRow = rowOf.get(edge.from) ?? 0
    const targetRow = rowOf.get(edge.to) ?? 0
    if (sourceRow === targetRow) {
      if (source.x <= target.x) {
        return { sourceSide: "right" as Side, targetSide: "left" as Side }
      }
      return { sourceSide: "left" as Side, targetSide: "right" as Side }
    }
    if (targetRow > sourceRow) {
      return { sourceSide: "bottom" as Side, targetSide: "top" as Side }
    }
    return { sourceSide: "top" as Side, targetSide: "bottom" as Side }
  })
  const { sourceT, targetT } = assignAnchors(d, nodes, sides)

  const rowTop = (row: number) => FLOW_MARGIN_TOP + row * (rowBandHeight + FLOW_ROW_GAP)
  const rowBottom = (row: number) => rowTop(row) + rowBandHeight
  const rightLane = width - 16
  const leftLane = 16

  const edges = d.edges.map((edge, index) => {
    const source = nodes[edge.from]
    const target = nodes[edge.to]
    if (!source || !target) return { points: [] }
    const { sourceSide, targetSide } = sides[index]
    const start = sideAnchor(source, sourceSide, sourceT.get(index) ?? 0.5)
    const end = sideAnchor(target, targetSide, targetT.get(index) ?? 0.5)
    const sourceRow = rowOf.get(edge.from) ?? 0
    const targetRow = rowOf.get(edge.to) ?? 0
    const points: ElkPoint[] = [start]

    if (sourceRow === targetRow) {
      const rowNodes = rows[sourceRow] ?? []
      const sourceX = source.x + source.width / 2
      const targetX = target.x + target.width / 2
      const between = rowNodes.some((node) => {
        if (node.id === edge.from || node.id === edge.to) return false
        const box = nodes[node.id]
        if (!box) return false
        const center = box.x + box.width / 2
        return center > Math.min(sourceX, targetX) && center < Math.max(sourceX, targetX)
      })
      if (!between) {
        if (Math.abs(start.y - end.y) < 0.5) {
          points.push(end)
        } else {
          const midX = (start.x + end.x) / 2
          points.push({ x: midX, y: start.y }, { x: midX, y: end.y }, end)
        }
      } else {
        const laneY = rowBottom(sourceRow) + FLOW_ROW_GAP / 2
        points.push(
          { x: start.x, y: laneY },
          { x: end.x, y: laneY },
          end,
        )
      }
    } else if (targetRow > sourceRow) {
      if (targetRow === sourceRow + 1) {
        const midY = rowBottom(sourceRow) + FLOW_ROW_GAP / 2
        if (Math.abs(start.x - end.x) < 0.5) {
          points.push({ x: start.x, y: midY }, end)
        } else {
          points.push(
            { x: start.x, y: midY },
            { x: end.x, y: midY },
            end,
          )
        }
      } else {
        const gapBelowSource = rowBottom(sourceRow) + FLOW_ROW_GAP / 2
        const gapAboveTarget = rowTop(targetRow) - FLOW_ROW_GAP / 2
        const laneX = rightLane
        points.push(
          { x: start.x, y: gapBelowSource },
          { x: laneX, y: gapBelowSource },
          { x: laneX, y: gapAboveTarget },
          { x: end.x, y: gapAboveTarget },
          end,
        )
      }
    } else {
      // Back edge: route through the outer margin and row gaps.
      const gapAboveSource = rowTop(sourceRow) - FLOW_ROW_GAP / 2
      const gapBelowTarget = rowBottom(targetRow) + FLOW_ROW_GAP / 2
      const laneX = end.x >= start.x ? rightLane : leftLane
      points.push(
        { x: start.x, y: gapAboveSource },
        { x: laneX, y: gapAboveSource },
        { x: laneX, y: gapBelowTarget },
        { x: end.x, y: gapBelowTarget },
        end,
      )
    }

    return { points: points.map((point) => ({ x: round(point.x), y: round(point.y) })) }
  })

  return { nodes, groups: {}, edges, width, height, mode: "serpentine" }
}

/* ------------------------------------------------------------------ */
/* Architecture column layout                                          */
/* ------------------------------------------------------------------ */

const ARCH_NODE_WIDTH = 200
const ARCH_GROUP_WIDTH = ARCH_NODE_WIDTH + 40
const ARCH_GROUP_PAD_X = 20
const ARCH_GROUP_PAD_TOP = 40
const ARCH_GROUP_PAD_BOTTOM = 20
const ARCH_NODE_GAP = 24
const ARCH_COL_GAP = 90
const ARCH_FRAME_PAD = 24
const ARCH_ACTOR_COL_WIDTH = 100
const ARCH_BREAKDOWN_GAP = 24
const TIER_ORDER: Tier[] = ["client", "frontend", "backend", "data", "external"]

function estimateBreakdownHeight(steps: string[] | undefined, width: number) {
  if (!steps || steps.length === 0) return 0
  const charsPerLine = Math.max(40, Math.floor(width / 6.6))
  const text = `Flow: ${steps.map((step, index) => `${index + 1}) ${step}`).join(" ")}`
  const words = text.split(/\s+/)
  let lines = 1
  let current = 0
  for (const word of words) {
    const next = current === 0 ? word.length : current + 1 + word.length
    if (next > charsPerLine && current > 0) {
      lines += 1
      current = word.length
    } else {
      current = next
    }
  }
  return Math.max(54, lines * 18 + 24)
}

function layoutArchitecture(d: Diagram): DiagramLayout {
  const actors = d.nodes.filter((node) => node.kind === "actor")
  const groupsByTier = new Map<Tier, DiagramGroup[]>()
  for (const tier of TIER_ORDER) groupsByTier.set(tier, [])
  for (const group of d.groups) {
    if (group.tier) groupsByTier.get(group.tier)?.push(group)
  }
  const orderedGroups = TIER_ORDER.flatMap((tier) => groupsByTier.get(tier) ?? [])

  const nodeSizeOf = (node: DiagramNode) =>
    node.kind === "actor"
      ? sizeForArchitectureActor(node.label, node.detail)
      : sizeForArchitectureNode(node.label, node.detail)

  const groupMetrics = orderedGroups.map((group) => {
    const members = d.nodes.filter(
      (node) => node.group === group.id && node.kind !== "actor",
    )
    const heights = members.map((node) => nodeSizeOf(node).height)
    const contentHeight =
      heights.reduce((sum, height) => sum + height, 0) +
      Math.max(0, members.length - 1) * ARCH_NODE_GAP
    return {
      group,
      members,
      height: ARCH_GROUP_PAD_TOP + contentHeight + ARCH_GROUP_PAD_BOTTOM,
    }
  })

  const hasActors = actors.length > 0
  const columns: { kind: "actors" | "group"; width: number; x: number }[] = []
  let cursorX = ARCH_FRAME_PAD
  if (hasActors) {
    columns.push({ kind: "actors", width: ARCH_ACTOR_COL_WIDTH, x: cursorX })
    cursorX += ARCH_ACTOR_COL_WIDTH + ARCH_COL_GAP
  }
  for (let index = 0; index < groupMetrics.length; index += 1) {
    columns.push({ kind: "group", width: ARCH_GROUP_WIDTH, x: cursorX })
    cursorX += ARCH_GROUP_WIDTH + ARCH_COL_GAP
  }
  const contentWidth = Math.max(ARCH_ACTOR_COL_WIDTH, cursorX - ARCH_COL_GAP - ARCH_FRAME_PAD)
  const frameWidth = ARCH_FRAME_PAD * 2 + contentWidth

  const maxGroupHeight = Math.max(0, ...groupMetrics.map((metric) => metric.height))
  const contentTop = ARCH_FRAME_PAD
  const contentHeight = Math.max(
    maxGroupHeight,
    ...actors.map((actor) => nodeSizeOf(actor).height),
  )

  const nodes: Record<string, Box> = {}
  const groups: Record<string, Box> = {}
  const nodeGroupTier = new Map<string, Tier>()

  groupMetrics.forEach((metric, index) => {
    const column = columns[(hasActors ? 1 : 0) + index]
    const x = column.x
    const y = contentTop + (maxGroupHeight - metric.height) / 2
    groups[metric.group.id] = {
      x,
      y,
      width: ARCH_GROUP_WIDTH,
      height: metric.height,
    }
    let nodeCursor = y + ARCH_GROUP_PAD_TOP
    metric.members.forEach((node) => {
      const size = nodeSizeOf(node)
      nodes[node.id] = {
        x: x + ARCH_GROUP_PAD_X,
        y: nodeCursor,
        width: size.width,
        height: size.height,
      }
      if (metric.group.tier) nodeGroupTier.set(node.id, metric.group.tier)
      nodeCursor += size.height + ARCH_NODE_GAP
    })
  })

  // Actors align to the first content node they connect to.
  const actorColumnX = ARCH_FRAME_PAD
  let previousActorBottom = -Infinity
  actors.forEach((actor) => {
    const size = nodeSizeOf(actor)
    const edge = d.edges.find((candidate) => {
      if (candidate.from === actor.id) return Boolean(nodes[candidate.to])
      if (candidate.to === actor.id) return Boolean(nodes[candidate.from])
      return false
    })
    let y = contentTop + (contentHeight - size.height) / 2
    if (edge) {
      const otherId = edge.from === actor.id ? edge.to : edge.from
      const other = nodes[otherId]
      if (other) y = other.y + other.height / 2 - size.height / 2
    }
    if (y < previousActorBottom + 16) y = previousActorBottom + 16
    const maxY = contentTop + contentHeight - size.height
    if (y > maxY) y = maxY
    nodes[actor.id] = {
      x: actorColumnX + (ARCH_ACTOR_COL_WIDTH - size.width) / 2,
      y,
      width: size.width,
      height: size.height,
    }
    previousActorBottom = y + size.height
  })

  const breakdownY = contentTop + contentHeight + ARCH_BREAKDOWN_GAP
  const breakdownWidth = frameWidth - ARCH_FRAME_PAD * 2
  const breakdownHeight = estimateBreakdownHeight(
    d.breakdown?.steps,
    breakdownWidth,
  )
  const frameHeight = breakdownY + (breakdownHeight || 0) + ARCH_FRAME_PAD
  const frame: Box = { x: 0, y: 0, width: frameWidth, height: frameHeight }
  const breakdown: Box | undefined = breakdownHeight
    ? {
        x: ARCH_FRAME_PAD,
        y: breakdownY,
        width: breakdownWidth,
        height: breakdownHeight,
      }
    : undefined

  // Edge routing across tier columns.
  const columnOf = new Map<string, number>()
  const columnBounds: { left: number; right: number }[] = []
  if (hasActors) {
    columnBounds.push({
      left: ARCH_FRAME_PAD,
      right: ARCH_FRAME_PAD + ARCH_ACTOR_COL_WIDTH,
    })
    for (const actor of actors) columnOf.set(actor.id, 0)
  }
  const columnOffset = hasActors ? 1 : 0
  groupMetrics.forEach((metric, index) => {
    const column = columns[columnOffset + index]
    columnBounds.push({
      left: column.x,
      right: column.x + ARCH_GROUP_WIDTH,
    })
    for (const member of metric.members) columnOf.set(member.id, columnOffset + index)
  })

  const gapCenter = (leftColumn: number, rightColumn: number) => {
    const left = columnBounds[leftColumn]
    const right = columnBounds[rightColumn]
    if (!left || !right) return ARCH_FRAME_PAD
    return (left.right + right.left) / 2
  }
  const gapKeyOf = (a: number, b: number) => `${Math.min(a, b)}:${Math.max(a, b)}`
  const gapUsage = new Map<string, number>()
  const gapTotals = new Map<string, number>()
  const edgeColumns = d.edges.map((edge) => {
    const sourceColumn = columnOf.get(edge.from) ?? 0
    const targetColumn = columnOf.get(edge.to) ?? 0
    if (Math.abs(sourceColumn - targetColumn) === 1) {
      const key = gapKeyOf(sourceColumn, targetColumn)
      gapTotals.set(key, (gapTotals.get(key) ?? 0) + 1)
    }
    return { sourceColumn, targetColumn }
  })
  const nextLane = (key: string, center: number, min: number, max: number) => {
    const total = gapTotals.get(key) ?? 1
    const index = gapUsage.get(key) ?? 0
    gapUsage.set(key, index + 1)
    const spread = total <= 1 ? 0 : (index - (total - 1) / 2) * 14
    return Math.min(max, Math.max(min, center + spread))
  }

  const sides = d.edges.map((edge, index) => {
    const source = nodes[edge.from]
    const target = nodes[edge.to]
    const { sourceColumn, targetColumn } = edgeColumns[index]
    if (!source || !target) {
      return { sourceSide: "right" as Side, targetSide: "left" as Side }
    }
    if (sourceColumn === targetColumn) {
      if (Math.abs(source.x - target.x) < 1) {
        if (target.y >= source.y) {
          return { sourceSide: "bottom" as Side, targetSide: "top" as Side }
        }
        return { sourceSide: "top" as Side, targetSide: "bottom" as Side }
      }
      if (source.x < target.x) {
        return { sourceSide: "right" as Side, targetSide: "left" as Side }
      }
      return { sourceSide: "left" as Side, targetSide: "right" as Side }
    }
    if (targetColumn > sourceColumn) {
      return { sourceSide: "right" as Side, targetSide: "left" as Side }
    }
    return { sourceSide: "left" as Side, targetSide: "right" as Side }
  })
  const { sourceT, targetT } = assignAnchors(d, nodes, sides)

  const contentBottom = contentTop + contentHeight
  const skipChannelBase = contentBottom + 10

  const edges = d.edges.map((edge, index) => {
    const source = nodes[edge.from]
    const target = nodes[edge.to]
    if (!source || !target) return { points: [] }
    const { sourceSide, targetSide } = sides[index]
    const start = sideAnchor(source, sourceSide, sourceT.get(index) ?? 0.5)
    const end = sideAnchor(target, targetSide, targetT.get(index) ?? 0.5)
    const { sourceColumn, targetColumn } = edgeColumns[index]
    const points: ElkPoint[] = [start]

    if (sourceColumn === targetColumn) {
      const column = columnBounds[sourceColumn]
      if (sourceSide === "bottom" && targetSide === "top") {
        const between = Object.entries(nodes).some(([id, box]) => {
          if (id === edge.from || id === edge.to) return false
          if ((columnOf.get(id) ?? -1) !== sourceColumn) return false
          const sourceBottom = source.y + source.height
          return box.y > sourceBottom - 1 && box.y < target.y
        })
        if (!between) {
          if (Math.abs(start.x - end.x) < 0.5) {
            points.push(end)
          } else {
            const midY = (start.y + end.y) / 2
            points.push(
              { x: start.x, y: midY },
              { x: end.x, y: midY },
              end,
            )
          }
        } else {
          const direction = column && column.right + 30 < frameWidth - ARCH_FRAME_PAD ? 1 : -1
          const laneX = column
            ? direction > 0
              ? column.right + 24
              : column.left - 24
            : start.x
          points.push(
            { x: start.x, y: source.y + source.height + 10 },
            { x: laneX, y: source.y + source.height + 10 },
            { x: laneX, y: target.y - 10 },
            { x: end.x, y: target.y - 10 },
            end,
          )
        }
      } else if (Math.abs(start.x - end.x) < 0.5) {
        points.push(end)
      } else {
        const midY = (start.y + end.y) / 2
        points.push(
          { x: start.x, y: midY },
          { x: end.x, y: midY },
          end,
        )
      }
    } else if (Math.abs(targetColumn - sourceColumn) === 1) {
      const key = gapKeyOf(sourceColumn, targetColumn)
      const leftColumn = Math.min(sourceColumn, targetColumn)
      const rightColumn = leftColumn + 1
      const leftBound = columnBounds[leftColumn]
      const rightBound = columnBounds[rightColumn]
      const center = gapCenter(leftColumn, rightColumn)
      const laneX = nextLane(
        key,
        center,
        (leftBound?.right ?? center - 20) + 14,
        (rightBound?.left ?? center + 20) - 14,
      )
      points.push(
        { x: laneX, y: start.y },
        { x: laneX, y: end.y },
        end,
      )
    } else {
      // Route edges that skip a tier through the gap right below the content.
      const direction = targetColumn > sourceColumn ? 1 : -1
      const sourceGap = direction > 0 ? sourceColumn : sourceColumn - 1
      const targetGap = direction > 0 ? targetColumn - 1 : targetColumn
      const sourceGapBoundsLeft = columnBounds[sourceGap]
      const sourceGapBoundsRight = columnBounds[sourceGap + 1]
      const targetGapBoundsLeft = columnBounds[targetGap]
      const targetGapBoundsRight = columnBounds[targetGap + 1]
      const sourceLaneX =
        sourceGapBoundsLeft && sourceGapBoundsRight
          ? (sourceGapBoundsLeft.right + sourceGapBoundsRight.left) / 2
          : start.x
      const targetLaneX =
        targetGapBoundsLeft && targetGapBoundsRight
          ? (targetGapBoundsLeft.right + targetGapBoundsRight.left) / 2
          : end.x
      const channelY = Math.min(
        (breakdown?.y ?? frameHeight) - 6,
        skipChannelBase + (index % 3) * 4,
      )
      points.push(
        { x: start.x, y: start.y },
        { x: sourceLaneX, y: start.y },
        { x: sourceLaneX, y: channelY },
        { x: targetLaneX, y: channelY },
        { x: targetLaneX, y: end.y },
        end,
      )
    }

    return { points: points.map((point) => ({ x: round(point.x), y: round(point.y) })) }
  })

  return {
    nodes,
    groups,
    edges,
    width: frameWidth,
    height: frameHeight,
    frame,
    breakdown,
    mode: "architecture",
  }
}

export async function layoutDiagram(d: Diagram): Promise<DiagramLayout> {
  if (d.type === "architecture") return layoutArchitecture(d)
  if (shouldUseSerpentine(d)) return layoutSerpentine(d)
  return layoutElk(d)
}
