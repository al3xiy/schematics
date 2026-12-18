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
  EDIT_SYSTEM_PROMPT,
  GENERATE_SYSTEM_PROMPT,
  tierGuidance,
  wrapGraph,
  wrapUserText,
} from "./prompts"
import { AI_TIMEOUT_MS, getModel } from "./provider"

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
 * Validates model output, drops dangling/self/duplicate edges and assigns
 * positions with dagre. The model never supplies coordinates.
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
}

function compactGraphForPrompt(graph: Graph) {
  return {
    nodes: graph.nodes.map((node) => ({
      id: node.id,
      kind: node.kind,
      label: node.label,
      parentId: node.parentId,
      color: node.color,
      props: {
        replicas: node.props.replicas,
        technology: node.props.technology,
        authRequired: node.props.authRequired,
        rateLimited: node.props.rateLimited,
        backupEnabled: node.props.backupEnabled,
        autoscaling: node.props.autoscaling,
        gpu: node.props.gpu,
      },
    })),
    groups: graph.groups.map((group) => ({
      id: group.id,
      type: group.type,
      label: group.label,
      parentId: group.parentId,
      color: group.color,
    })),
    edges: graph.edges.map((edge) => ({
      id: edge.id,
      source: edge.source,
      target: edge.target,
      protocol: edge.protocol,
      async: edge.async,
      label: edge.label,
    })),
  }
}

export async function generateArchitecture(
  prompt: string,
  tier: ScaleTier,
  options: { currentGraph?: Graph } = {},
): Promise<GenerateResult> {
  const hasCurrentGraph = Boolean(
    options.currentGraph &&
      (options.currentGraph.nodes.length > 0 || options.currentGraph.groups.length > 0),
  )
  const system = hasCurrentGraph
    ? `${EDIT_SYSTEM_PROMPT}\n\nTier guidance: ${tierGuidance(tier)}`
    : `${GENERATE_SYSTEM_PROMPT}\n\nTier guidance: ${tierGuidance(tier)}`
  const current = hasCurrentGraph
    ? `\n\n${wrapGraph(JSON.stringify(compactGraphForPrompt(options.currentGraph!)))}\n\nUpdate this architecture as requested. Return the complete graph.`
    : ""

  let object: LlmGeneratedGraph | null = null
  let lastError: unknown = null
  const attempts = 3
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      const result = await generateObject({
        model: getModel(),
        schema: LlmGeneratedGraph,
        system,
        prompt: `${
          hasCurrentGraph
            ? "Apply this change to the architecture at the"
            : "Design an architecture for this request at the"
        } ${tier} tier.\n\n${wrapUserText(prompt)}${current}\n\nFill every field in every node.props object. Use an empty string for text fields and parentId that do not apply and 0 for maxQueueLength when not applicable. Use "auto" only when no colour fits. Return an empty assumptions array if nothing was ambiguous. Return valid JSON matching the schema.`,
        maxOutputTokens: 12_000,
        temperature: hasCurrentGraph ? 0.1 : Math.max(0, 0.2 - attempt * 0.05),
        abortSignal: AbortSignal.timeout(AI_TIMEOUT_MS),
      })
      object = result.object
      break
    } catch (error) {
      lastError = error
      const message = error instanceof Error ? error.message : String(error)
      const retryable =
        message.includes("Failed to generate JSON") ||
        message.includes("json_validate_failed") ||
        message.includes("truncated") ||
        message.includes("max completion tokens") ||
        message.includes("No object generated") ||
        (error instanceof Error && error.name === "AI_NoObjectGeneratedError")
      if (!retryable || attempt === attempts - 1) throw error
      await new Promise((resolve) => setTimeout(resolve, 500))
    }
  }
  if (!object) throw lastError ?? new Error("The model returned no architecture.")

  const graph = postProcessGeneratedGraph(normaliseLlmGraph(object))
  return {
    graph,
    title: object.title.trim().slice(0, 120),
    summary: object.summary.trim().slice(0, 600),
    assumptions: object.assumptions.map((item) => item.trim()).filter(Boolean),
  }
}
