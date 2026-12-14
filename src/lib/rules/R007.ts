import { makeFinding, type Finding, type Rule } from "./types"

const DATASTORE_KINDS = new Set(["database", "cache", "queue", "vector-db"])

export const R007: Rule = (graph) => {
  const findings: Finding[] = []
  const publicZone = graph.groups.find((group) => group.type === "public-zone")

  for (const node of graph.nodes) {
    if (!DATASTORE_KINDS.has(node.kind)) continue

    const directFromClient = graph.edges.some(
      (edge) =>
        edge.target === node.id &&
        graph.nodes.find((candidate) => candidate.id === edge.source)?.kind === "client",
    )
    const inPublicZone = publicZone ? node.parentId === publicZone.id : false

    if (directFromClient || inPublicZone) {
      findings.push(
        makeFinding({
          ruleId: "R007",
          nodeIds: [node.id],
          severity: "critical",
          title: "Exposed datastore",
          why: "A datastore is reachable directly from the public side of the design, bypassing application checks and credentials.",
          fix: "Move the datastore behind a private boundary and only expose it to backend services.",
        }),
      )
    }
  }

  return findings
}
