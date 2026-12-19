import { layoutBounds, layoutGraph } from "@/lib/graph/layout"
import { snap } from "@/lib/graph/flow-adapter"
import {
  GeneratedGraph,
  SCHEMA_VERSION,
  type Graph,
  type ScaleTier,
} from "@/lib/graph/schema"
import { generateDiagram } from "@/lib/diagram/generate"

function cleanGroupParents<T extends { id: string; parentId?: string }>(
  groups: T[],
): T[] {
  const ids = new Set(groups.map((group) => group.id))
  return groups.map((group) => {
    if (!group.parentId) return group
    if (group.parentId === group.id || !ids.has(group.parentId)) {
      return { ...group, parentId: undefined }
    }
    // Reject cycles.
    let current = groups.find((candidate) => candidate.id === group.parentId)
    const seen = new Set<string>([group.id])
    while (current) {
      if (seen.has(current.id)) return { ...group, parentId: undefined }
      seen.add(current.id)
      const parentId: string | undefined = current.parentId
      current = parentId
        ? groups.find((candidate) => candidate.id === parentId)
        : undefined
    }
    return group
  })
}

/**
 * Validates a legacy generated graph, drops dangling/self/duplicate edges and
 * assigns positions with dagre. Kept for preset/import compatibility; the AI
 * pipeline uses the ELK-based diagram generator.
 */
export function postProcessGeneratedGraph(input: GeneratedGraph): Graph {
  const nodeIds = new Set<string>()
  const uniqueNodes = input.nodes.filter((node) => {
    if (nodeIds.has(node.id)) return false
    nodeIds.add(node.id)
    return true
  })

  const groupIds = new Set<string>()
  const uniqueGroups = cleanGroupParents(
    input.groups.filter((group) => {
      if (groupIds.has(group.id)) return false
      groupIds.add(group.id)
      return true
    }),
  )
  const validGroupIds = new Set(uniqueGroups.map((group) => group.id))

  const withParents = uniqueNodes.map((node) => ({
    ...node,
    parentId: node.parentId && validGroupIds.has(node.parentId) ? node.parentId : undefined,
  }))

  const edgeKeys = new Set<string>()
  const edges = input.edges.filter((edge) => {
    if (!nodeIds.has(edge.source) || !nodeIds.has(edge.target)) return false
    if (edge.source === edge.target) return false
    const key = `${edge.source}->${edge.target}:${edge.protocol}`
    if (edgeKeys.has(key)) return false
    edgeKeys.add(key)
    return true
  })

  const unlaid: Graph = {
    schemaVersion: SCHEMA_VERSION,
    nodes: withParents.map((node) => ({
      ...node,
      position: { x: 0, y: 0 },
    })),
    groups: uniqueGroups.map((group) => ({
      ...group,
      position: { x: 0, y: 0 },
      size: { width: 480, height: 320 },
    })),
    edges,
  }

  const laid = layoutGraph(unlaid)
  const bounds = layoutBounds(laid)

  return {
    ...laid,
    nodes: laid.nodes.map((node) => ({
      ...node,
      position: {
        x: snap(node.position.x - Math.min(0, bounds.x)),
        y: snap(node.position.y - Math.min(0, bounds.y)),
      },
    })),
    groups: laid.groups.map((group) => ({
      ...group,
      position: {
        x: snap(group.position.x - Math.min(0, bounds.x)),
        y: snap(group.position.y - Math.min(0, bounds.y)),
      },
    })),
  }
}

export interface GenerateResult {
  graph: Graph
  title: string
  summary: string
  assumptions: string[]
  warnings: string[]
}

/**
 * AI chat create/edit entry point. Runs the classify -> plan -> JSON ->
 * validate/repair -> ELK layout pipeline; the model never supplies coordinates.
 */
export async function generateArchitecture(
  prompt: string,
  _tier: ScaleTier,
  options: { currentGraph?: Graph; currentTitle?: string } = {},
): Promise<GenerateResult> {
  const result = await generateDiagram(prompt, {
    currentGraph: options.currentGraph,
    currentTitle: options.currentTitle,
  })
  return {
    graph: result.graph,
    title: result.title,
    summary: result.summary,
    assumptions: result.assumptions,
    warnings: result.warnings,
  }
}
