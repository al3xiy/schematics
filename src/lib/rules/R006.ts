import { makeFinding, type Rule } from "./types"

export const R006: Rule = (graph, { tier }) => {
  if (graph.nodes.length <= 3) return []
  if (graph.nodes.some((node) => node.kind === "monitoring")) return []

  return [
    makeFinding({
      ruleId: "R006",
      nodeIds: [],
      severity: tier === "prototype" ? "info" : "warning",
      title: "No observability",
      why: "The design has more than three components but no monitoring, so failures and slow paths would be invisible.",
      fix: "Add a monitoring component for metrics, logs and alerts on the critical path.",
    }),
  ]
}
