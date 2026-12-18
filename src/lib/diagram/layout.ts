import ELK from "elkjs/lib/elk.bundled.js"
import type { ElkExtendedEdge, ElkNode, ElkPoint } from "elkjs/lib/elk-api"

import type { Diagram, DiagramGroup, DiagramNode } from "./schema"
import { sizeForDiagramNode } from "./sizing"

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
}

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

function buildGroupTree(
  group: DiagramGroup,
  d: Diagram,
): ElkNode {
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

export async function layoutDiagram(d: Diagram): Promise<DiagramLayout> {
  const hasGroups = d.groups.length > 0

  const root: ElkNode = {
    id: "root",
    layoutOptions: {
      "elk.algorithm": "layered",
      "elk.direction": d.direction === "down" ? "DOWN" : "RIGHT",
      "elk.edgeRouting": "ORTHOGONAL",
      "elk.hierarchyHandling": "INCLUDE_CHILDREN",
      "elk.layered.spacing.nodeNodeBetweenLayers": "64",
      "elk.spacing.nodeNode": "40",
      "elk.spacing.edgeNode": "24",
      "elk.spacing.edgeEdge": "16",
      "elk.layered.considerModelOrder.strategy": "NODES_AND_EDGES",
      // Wraps long flows into rows, the closest match to Eraser's flow charts.
      // Wrapping is unreliable with groups, so only use it for ungrouped flowcharts.
      ...(d.type === "flowchart" && !hasGroups
        ? {
            "elk.layered.wrapping.strategy": "MULTI_EDGE",
            "elk.layered.wrapping.additionalEdgeSpacing": "24",
          }
        : {}),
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
  }
}
