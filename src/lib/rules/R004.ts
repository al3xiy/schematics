import { makeFinding, type Rule } from "./types"

export const R004: Rule = (graph, { tier }) => {
  const severity = tier === "prototype" ? "info" : "warning"
  return graph.nodes
    .filter((node) => node.kind === "queue")
    .filter(
      (node) => !node.props.maxQueueLength || !node.props.hasDeadLetterQueue,
    )
    .map((node) => {
      const missing = [
        !node.props.maxQueueLength ? "no maximum length" : null,
        !node.props.hasDeadLetterQueue ? "no dead-letter queue" : null,
      ]
        .filter(Boolean)
        .join(" and ")

      return makeFinding({
        ruleId: "R004",
        nodeIds: [node.id],
        severity,
        title: "Unbounded queue",
        why: `${node.label} has ${missing}, so a producer spike or a poison message can grow the backlog without bound.`,
        fix: "Set a maximum queue length and route messages that keep failing to a dead-letter queue.",
      })
    })
}
