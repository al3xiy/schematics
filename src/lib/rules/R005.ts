import { makeFinding, outgoingEdges, type Finding, type Rule } from "./types"

const PROTECTED_KINDS = new Set(["backend", "api-gateway"])

export const R005: Rule = (graph) => {
  const findings: Finding[] = []
  const seen = new Set<string>()

  for (const client of graph.nodes.filter((node) => node.kind === "client")) {
    const queue: { path: string[]; hasAuth: boolean }[] = [
      { path: [client.id], hasAuth: false },
    ]

    while (queue.length > 0) {
      const current = queue.shift()!
      const lastId = current.path[current.path.length - 1]
      const last = graph.nodes.find((node) => node.id === lastId)

      if (last && PROTECTED_KINDS.has(last.kind) && current.path.length > 1) {
        if (!current.hasAuth && last.props.authRequired !== true && !seen.has(last.id)) {
          // The first application node after the client decides the boundary.
          const entryId = current.path[1]
          const entry = graph.nodes.find((node) => node.id === entryId)
          if (!entry || entry.props.authRequired !== true) {
            seen.add(last.id)
            findings.push(
              makeFinding({
                ruleId: "R005",
                nodeIds: [client.id, last.id],
                severity: "critical",
                title: "No auth boundary",
                why: `A request can travel from ${client.label} to ${last.label} without passing an auth service, so the endpoint trusts anyone who can reach it.`,
                fix: "Put an auth service on the path, or require authentication at the entry gateway.",
              }),
            )
          }
        }
      }

      for (const edge of outgoingEdges(graph, lastId)) {
        if (current.path.includes(edge.target)) continue
        queue.push({
          path: [...current.path, edge.target],
          hasAuth:
            current.hasAuth ||
            graph.nodes.find((node) => node.id === edge.target)?.kind === "auth-service",
        })
      }
    }
  }

  return findings
}
