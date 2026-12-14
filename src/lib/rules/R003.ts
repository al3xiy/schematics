import { incomingEdges, makeFinding, nodeKind, type Finding, type Rule } from "./types"

export const R003: Rule = (graph, { tier }) => {
  const severity = tier === "prototype" ? "info" : "warning"
  const hasCache = graph.nodes.some((node) => node.kind === "cache")
  if (hasCache) return []

  const findings: Finding[] = []
  for (const node of graph.nodes) {
    if (node.kind !== "database") continue
    const readByBackend = incomingEdges(graph, node.id).some(
      (edge) => nodeKind(graph, edge.source) === "backend",
    )
    if (!readByBackend) continue

    findings.push(
      makeFinding({
        ruleId: "R003",
        nodeIds: [node.id],
        severity,
        title: "Missing cache",
        why: "Every backend read reaches the database, so repeat traffic costs latency and load.",
        fix: "Add a cache between the backend and database for repeat reads, with a clear expiry policy.",
      }),
    )
  }
  return findings
}
