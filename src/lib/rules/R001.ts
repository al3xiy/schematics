import { makeFinding, type Rule } from "./types"

const STATEFUL_KINDS = new Set(["database", "cache", "queue", "vector-db"])

export const R001: Rule = (graph, { tier }) => {
  const severity =
    tier === "1m" || tier === "100m" ? "critical" : tier === "10k" ? "warning" : "info"

  return graph.nodes
    .filter((node) => {
      const stateful = node.props.stateful === true || STATEFUL_KINDS.has(node.kind)
      return stateful && node.props.replicas < 2
    })
    .map((node) =>
      makeFinding({
        ruleId: "R001",
        nodeIds: [node.id],
        severity,
        title: "Stateful single point of failure",
        why: `${node.label} holds state on one instance. If it fails, its data or traffic has no healthy copy to fall back on.`,
        fix: "Run at least two replicas with replication, or move to a managed service that provides failover.",
      }),
    )
}
