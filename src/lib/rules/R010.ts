import { incomingEdges, makeFinding, nodeKind, type Finding, type Rule } from "./types"

export const R010: Rule = (graph, { tier }) => {
  const severity = tier === "prototype" ? "info" : "warning"
  if (tier === "prototype") {
    // The rule only exists from 10k upwards; prototype reports nothing here.
    return []
  }

  const findings: Finding[] = []
  for (const node of graph.nodes) {
    if (node.kind !== "inference-server") continue
    if (node.props.replicas >= 2) continue
    if (node.props.autoscaling === true) continue

    const queued = incomingEdges(graph, node.id).some(
      (edge) => nodeKind(graph, edge.source) === "queue",
    )
    if (queued) continue

    findings.push(
      makeFinding({
        ruleId: "R010",
        nodeIds: [node.id],
        severity,
        title: "Inference without scaling or buffering",
        why: "One fixed inference server has no replica to absorb traffic and no queue to buffer bursts, so latency spikes and requests fail under load.",
        fix: "Enable autoscaling, add a second replica, or place a queue in front of the inference workers.",
      }),
    )
  }

  return findings
}
