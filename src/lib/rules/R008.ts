import { makeFinding, reachableStates, type Finding, type Rule } from "./types"

const PROXY_KINDS = new Set(["load-balancer", "reverse-proxy", "api-gateway"])

export const R008: Rule = (graph, { tier }) => {
  const severity = tier === "prototype" ? "info" : "warning"
  const clients = graph.nodes.filter((node) => node.kind === "client")
  if (clients.length === 0) return []

  const backends = graph.nodes.filter(
    (node) => node.kind === "backend" && node.props.replicas > 1,
  )
  const findings: Finding[] = []

  for (const backend of backends) {
    const balanced = clients.some((client) => {
      const states = reachableStates(
        graph,
        client.id,
        false,
        (hasProxy, nodeId) =>
          hasProxy ||
          PROXY_KINDS.has(
            graph.nodes.find((node) => node.id === nodeId)?.kind ?? "",
          ),
      )
      return states.with.has(backend.id)
    })

    if (!balanced) {
      findings.push(
        makeFinding({
          ruleId: "R008",
          nodeIds: [backend.id],
          severity,
          title: "Replicas without load balancing",
          why: `${backend.label} runs ${backend.props.replicas} replicas but no load balancer, reverse proxy or API gateway sits between it and the client, so traffic does not distribute across them.`,
          fix: "Add a load balancer, reverse proxy or API gateway in front of the replicated backend.",
        }),
      )
    }
  }

  return findings
}
