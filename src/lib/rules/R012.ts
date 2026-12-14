import { makeFinding, outgoingEdges, type Finding, type Rule } from "./types"

const EDGE_KINDS = new Set(["reverse-proxy", "api-gateway", "llm-gateway"])

export const R012: Rule = (graph, { tier }) => {
  const severity = tier === "prototype" ? "info" : "warning"
  const findings: Finding[] = []
  const seen = new Set<string>()

  for (const client of graph.nodes.filter((node) => node.kind === "client")) {
    for (const edge of outgoingEdges(graph, client.id)) {
      const entry = graph.nodes.find((node) => node.id === edge.target)
      if (!entry || !EDGE_KINDS.has(entry.kind)) continue
      if (entry.props.rateLimited === true || seen.has(entry.id)) continue
      seen.add(entry.id)

      findings.push(
        makeFinding({
          ruleId: "R012",
          nodeIds: [entry.id],
          severity,
          title: "No rate limiting at the edge",
          why: `${entry.label} is reachable directly from the client without rate limiting, so a single caller can exhaust capacity.`,
          fix: "Enable rate limiting at the edge, keyed by API key or client identity.",
        }),
      )
    }
  }

  return findings
}
