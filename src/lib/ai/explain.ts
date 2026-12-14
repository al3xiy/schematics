import { streamText } from "ai"

import type { Graph, ScaleTier } from "@/lib/graph/schema"
import type { Finding } from "@/lib/rules/types"
import {
  EXPLAIN_NODE_SYSTEM_PROMPT,
  EXPLAIN_REVIEW_SYSTEM_PROMPT,
  tierGuidance,
  wrapFindings,
  wrapGraph,
} from "./prompts"
import { AI_TIMEOUT_MS, getModel } from "./provider"

const MAX_NODES = 60

function capGraph(graph: Graph): Graph {
  const nodes = graph.nodes.slice(0, MAX_NODES).map((node) => ({
    ...node,
    label: node.label.slice(0, 60),
    props: {
      ...node.props,
      notes: node.props.notes ? node.props.notes.slice(0, 200) : undefined,
      technology: node.props.technology?.slice(0, 40),
      region: node.props.region?.slice(0, 40),
      gpu: node.props.gpu?.slice(0, 40),
    },
  }))
  const ids = new Set(nodes.map((node) => node.id))
  return {
    ...graph,
    nodes,
    edges: graph.edges
      .filter((edge) => ids.has(edge.source) && ids.has(edge.target))
      .slice(0, 240),
    groups: graph.groups.slice(0, 20),
  }
}

export function streamReviewExplanation(
  graph: Graph,
  tier: ScaleTier,
  findings: Finding[],
) {
  const capped = capGraph(graph)
  const result = streamText({
    model: getModel(),
    system: `${EXPLAIN_REVIEW_SYSTEM_PROMPT}\n\nTier guidance: ${tierGuidance(tier)}`,
    prompt: `Explain this design at the ${tier} tier. Use only the findings below.\n\n${wrapGraph(JSON.stringify(capped))}\n\n${wrapFindings(findings)}`,
    maxOutputTokens: 1800,
    temperature: 0.3,
    abortSignal: AbortSignal.timeout(AI_TIMEOUT_MS),
  })
  return result.toTextStreamResponse()
}

export function streamNodeExplanation(graph: Graph, tier: ScaleTier, nodeId: string) {
  const capped = capGraph(graph)
  const node = capped.nodes.find((candidate) => candidate.id === nodeId)
  if (!node) {
    throw new Error("That component is no longer in the design.")
  }

  const result = streamText({
    model: getModel(),
    system: `${EXPLAIN_NODE_SYSTEM_PROMPT}\n\nTier guidance: ${tierGuidance(tier)}`,
    prompt: `Explain the selected component at the ${tier} tier.\n\n${wrapGraph(JSON.stringify(capped))}\n\nSelected node id: ${nodeId}`,
    maxOutputTokens: 1200,
    temperature: 0.3,
    abortSignal: AbortSignal.timeout(AI_TIMEOUT_MS),
  })
  return result.toTextStreamResponse()
}
