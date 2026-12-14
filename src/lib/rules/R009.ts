import { makeFinding, type Finding, type Rule } from "./types"

export const R009: Rule = (graph, { tier }) => {
  if (graph.nodes.some((node) => node.kind === "llm-gateway")) return []
  const severity = tier === "prototype" ? "info" : "warning"
  const findings: Finding[] = []

  for (const edge of graph.edges) {
    const source = graph.nodes.find((node) => node.id === edge.source)
    const target = graph.nodes.find((node) => node.id === edge.target)
    if (!source || !target || source.kind !== "backend") continue

    const label = target.label.toLowerCase()
    const looksLikeLlm =
      target.kind === "external-service" &&
      ["llm", "openai", "anthropic"].some((word) => label.includes(word))

    if (target.kind !== "inference-server" && !looksLikeLlm) continue

    findings.push(
      makeFinding({
        ruleId: "R009",
        nodeIds: [source.id, target.id],
        severity,
        title: "LLM without gateway",
        why: `${source.label} calls ${target.label} directly, so quota, retries, fallback and prompt logging have no central control point.`,
        fix: "Route model calls through an LLM gateway such as LiteLLM.",
      }),
    )
  }

  return findings
}
