import {
  incomingEdges,
  makeFinding,
  outgoingEdges,
  type Finding,
  type Rule,
} from "./types"

export const R013: Rule = (graph) => {
  const findings: Finding[] = []
  const degree = new Map<string, number>()
  for (const node of graph.nodes) degree.set(node.id, 0)
  for (const edge of graph.edges) {
    degree.set(edge.source, (degree.get(edge.source) ?? 0) + 1)
    degree.set(edge.target, (degree.get(edge.target) ?? 0) + 1)
  }

  const orphans = graph.nodes.filter((node) => (degree.get(node.id) ?? 0) === 0)
  for (const node of orphans) {
    findings.push(
      makeFinding({
        ruleId: "R013",
        nodeIds: [node.id],
        severity: "info",
        title: "Orphan component",
        why: `${node.label} has no connections, so it does not take part in any request path.`,
        fix: "Connect it to the path it serves, or remove it from the design.",
      }),
    )
  }

  // A chain of more than four consecutive synchronous edges, walked from
  // nodes that are not themselves the target of a synchronous edge.
  const starts = graph.nodes.filter(
    (node) =>
      outgoingEdges(graph, node.id).some((edge) => !edge.async) &&
      !incomingEdges(graph, node.id).some((edge) => !edge.async),
  )

  function walk(path: string[]) {
    const last = path[path.length - 1]
    let extended = false
    for (const edge of outgoingEdges(graph, last)) {
      if (edge.async) continue
      if (path.includes(edge.target)) continue
      extended = true
      walk([...path, edge.target])
    }
    if (!extended && path.length - 1 > 4) {
      findings.push(
        makeFinding({
          ruleId: "R013",
          nodeIds: path,
          severity: "info",
          title: "Long synchronous chain",
          why: "More than four synchronous hops sit between the first and last component, so each caller waits for the whole chain and any slow link stalls the request.",
          fix: "Break the chain with a queue or cache, or collapse adjacent services.",
        }),
      )
    }
  }

  for (const node of starts) {
    walk([node.id])
  }

  return findings
}
