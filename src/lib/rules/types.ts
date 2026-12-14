import type { Graph, ScaleTier } from "@/lib/graph/schema"

export type Severity = "info" | "warning" | "critical"

export interface Finding {
  id: string
  ruleId: string
  severity: Severity
  nodeIds: string[]
  title: string
  why: string
  fix: string
}

export interface RuleContext {
  tier: ScaleTier
}

export type Rule = (graph: Graph, ctx: RuleContext) => Finding[]

export const SEVERITY_ORDER: Record<Severity, number> = {
  critical: 0,
  warning: 1,
  info: 2,
}

export const TIER_RANK: Record<ScaleTier, number> = {
  prototype: 0,
  "10k": 1,
  "1m": 2,
  "100m": 3,
}

export function makeFinding(input: {
  ruleId: string
  nodeIds: string[]
  severity: Severity
  title: string
  why: string
  fix: string
}): Finding {
  return {
    ...input,
    id: `${input.ruleId}:${input.nodeIds.join(",")}`,
  }
}

export function downgrade(severity: Severity): Severity {
  if (severity === "critical") return "warning"
  if (severity === "warning") return "info"
  return "info"
}

export function outgoingEdges(graph: Graph, nodeId: string) {
  return graph.edges.filter((edge) => edge.source === nodeId)
}

export function incomingEdges(graph: Graph, nodeId: string) {
  return graph.edges.filter((edge) => edge.target === nodeId)
}

export function nodeById(graph: Graph, id: string) {
  return graph.nodes.find((node) => node.id === id)
}

export function nodeKind(graph: Graph, id: string) {
  return nodeById(graph, id)?.kind
}

export function findNodeByKind(graph: Graph, kind: string) {
  return graph.nodes.filter((node) => node.kind === kind)
}

export interface Reachability {
  /** Nodes reachable by at least one path where the tracked state is false. */
  without: Map<string, string[]>
  /** Nodes reachable by at least one path where the tracked state is true. */
  with: Map<string, string[]>
}

/**
 * BFS from `startId` that tracks a boolean along each path (for example
 * "has this path passed an auth service?"). Returns both the nodes reachable
 * with the state true and with the state false, plus one path for each.
 */
export function reachableStates(
  graph: Graph,
  startId: string,
  initial: boolean,
  transition: (state: boolean, nodeId: string) => boolean,
): Reachability {
  const adjacency = new Map<string, string[]>()
  for (const edge of graph.edges) {
    const list = adjacency.get(edge.source) ?? []
    list.push(edge.target)
    adjacency.set(edge.source, list)
  }

  const without = new Map<string, string[]>()
  const withState = new Map<string, string[]>()
  const seen = new Set<string>()
  const queue: { id: string; state: boolean; path: string[] }[] = [
    { id: startId, state: initial, path: [startId] },
  ]

  while (queue.length > 0) {
    const current = queue.shift()!
    const key = `${current.id}:${current.state}`
    if (seen.has(key)) continue
    seen.add(key)
    if (current.state) {
      if (!withState.has(current.id)) withState.set(current.id, current.path)
    } else if (!without.has(current.id)) {
      without.set(current.id, current.path)
    }

    for (const next of adjacency.get(current.id) ?? []) {
      if (current.path.includes(next)) continue
      queue.push({
        id: next,
        state: transition(current.state, next),
        path: [...current.path, next],
      })
    }
  }

  return { without, with: withState }
}

export function isReachableFrom(
  graph: Graph,
  sourceId: string,
  targetId: string,
): { reachable: boolean; path: string[] } {
  const adjacency = new Map<string, string[]>()
  for (const edge of graph.edges) {
    const list = adjacency.get(edge.source) ?? []
    list.push(edge.target)
    adjacency.set(edge.source, list)
  }
  const queue: { id: string; path: string[] }[] = [{ id: sourceId, path: [sourceId] }]
  const seen = new Set<string>()
  while (queue.length > 0) {
    const current = queue.shift()!
    if (current.id === targetId) return { reachable: true, path: current.path }
    if (seen.has(current.id)) continue
    seen.add(current.id)
    for (const next of adjacency.get(current.id) ?? []) {
      if (current.path.includes(next)) continue
      queue.push({ id: next, path: [...current.path, next] })
    }
  }
  return { reachable: false, path: [] }
}
