import type { Graph } from "./schema"

function canonicalGraph(graph: Graph) {
  return {
    schemaVersion: graph.schemaVersion,
    nodes: [...graph.nodes]
      .sort((a, b) => a.id.localeCompare(b.id))
      .map((node) => ({
        id: node.id,
        kind: node.kind,
        label: node.label,
        parentId: node.parentId ?? null,
        props: node.props,
      })),
    groups: [...graph.groups]
      .sort((a, b) => a.id.localeCompare(b.id))
      .map((group) => ({ id: group.id, type: group.type, label: group.label })),
    edges: [...graph.edges]
      .sort((a, b) => a.id.localeCompare(b.id))
      .map((edge) => ({
        id: edge.id,
        source: edge.source,
        target: edge.target,
        protocol: edge.protocol,
        async: edge.async,
        label: edge.label ?? null,
      })),
  }
}

/** Content hash: positions and group sizes are excluded so moving a node does not miss the cache. */
export async function hashGraph(graph: Graph): Promise<string> {
  const data = new TextEncoder().encode(JSON.stringify(canonicalGraph(graph)))
  const digest = await crypto.subtle.digest("SHA-256", data)
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("")
}
