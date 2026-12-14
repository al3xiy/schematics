import {
  Graph,
  GraphEdge,
  GraphGroup,
  GraphNode,
  SCHEMA_VERSION,
  type EdgeProtocol,
  type GroupType,
  type NodeKind,
  type NodeProps,
} from "@/lib/graph/schema"

export function testNode(
  id: string,
  kind: NodeKind,
  props: Partial<NodeProps> = {},
  extra: { parentId?: string; label?: string; x?: number; y?: number } = {},
): GraphNode {
  return GraphNode.parse({
    id,
    kind,
    label: extra.label ?? `${kind} ${id}`,
    position: { x: extra.x ?? 0, y: extra.y ?? 0 },
    parentId: extra.parentId,
    props: { replicas: 1, ...props },
  })
}

export function testGroup(
  id: string,
  type: GroupType,
  options: { x?: number; y?: number; width?: number; height?: number } = {},
): GraphGroup {
  return GraphGroup.parse({
    id,
    type,
    label: type,
    position: { x: options.x ?? 0, y: options.y ?? 0 },
    size: { width: options.width ?? 480, height: options.height ?? 320 },
  })
}

export function testEdge(
  id: string,
  source: string,
  target: string,
  options: { protocol?: EdgeProtocol; async?: boolean; label?: string } = {},
): GraphEdge {
  return GraphEdge.parse({
    id,
    source,
    target,
    protocol: options.protocol ?? "https",
    async: options.async ?? false,
    label: options.label,
  })
}

export function testGraph(
  nodes: GraphNode[],
  edges: GraphEdge[] = [],
  groups: GraphGroup[] = [],
): Graph {
  return Graph.parse({ schemaVersion: SCHEMA_VERSION, nodes, edges, groups })
}
