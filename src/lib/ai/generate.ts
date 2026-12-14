import { generateObject } from "ai"

import { layoutGraph } from "@/lib/graph/layout"
import { layoutBounds } from "@/lib/graph/layout"
import { snap } from "@/lib/graph/flow-adapter"
import {
  GeneratedGraph,
  LlmGeneratedGraph,
  normaliseLlmGraph,
  SCHEMA_VERSION,
  type Graph,
  type ScaleTier,
} from "@/lib/graph/schema"
import {
  GENERATE_SYSTEM_PROMPT,
  tierGuidance,
  wrapUserText,
} from "./prompts"
import { AI_TIMEOUT_MS, getModel } from "./provider"

const MAX_NODES = 60

/**
 * Validates model output, drops dangling/self/duplicate edges, caps size and
 * assigns positions with dagre. The model never supplies coordinates.
 */
export function postProcessGeneratedGraph(input: GeneratedGraph): Graph {
  const nodes = input.nodes.slice(0, MAX_NODES)
  const nodeIds = new Set<string>()
  const uniqueNodes = nodes.filter((node) => {
    if (nodeIds.has(node.id)) return false
    nodeIds.add(node.id)
    return true
  })

  const groupIds = new Set<string>()
  const uniqueGroups = input.groups.filter((group) => {
    if (groupIds.has(group.id)) return false
    groupIds.add(group.id)
    return true
  })

  const withParents = uniqueNodes.map((node) => ({
    ...node,
    parentId: node.parentId && groupIds.has(node.parentId) ? node.parentId : undefined,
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

export async function generateArchitecture(
  prompt: string,
  tier: ScaleTier,
): Promise<Graph> {
  const { object } = await generateObject({
    model: getModel(),
    schema: LlmGeneratedGraph,
    system: `${GENERATE_SYSTEM_PROMPT}\n\nTier guidance: ${tierGuidance(tier)}`,
    prompt: `Design an architecture for this request at the ${tier} tier.\n\n${wrapUserText(prompt)}\n\nFill every field in every node.props object. Use an empty string for text fields that do not apply and 0 for maxQueueLength when not applicable.`,
    maxOutputTokens: 4000,
    temperature: 0.3,
    abortSignal: AbortSignal.timeout(AI_TIMEOUT_MS),
  })

  return postProcessGeneratedGraph(normaliseLlmGraph(object))
}
