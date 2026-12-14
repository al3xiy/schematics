import { findNodeByKind, isReachableFrom, makeFinding, type Finding, type Rule } from "./types"

const STATELESS_KINDS = new Set(["backend", "api-gateway", "reverse-proxy", "inference-server"])

export const R002: Rule = (graph, { tier }) => {
  const severity = tier === "prototype" ? "info" : "warning"
  const loadBalancers = findNodeByKind(graph, "load-balancer")
  const findings: Finding[] = []

  for (const node of graph.nodes) {
    if (!STATELESS_KINDS.has(node.kind) || node.props.replicas >= 2) continue
    const behindBalancer = loadBalancers.some(
      (balancer) => isReachableFrom(graph, balancer.id, node.id).reachable,
    )
    if (behindBalancer) continue

    findings.push(
      makeFinding({
        ruleId: "R002",
        nodeIds: [node.id],
        severity,
        title: "Stateless single instance",
        why: `${node.label} runs on one instance with no load balancer upstream, so a restart takes it offline and throughput is capped.`,
        fix: "Run at least two replicas behind a load balancer or reverse proxy.",
      }),
    )
  }

  return findings
}
