import { CATALOG } from "./catalog"
import { snap } from "./flow-adapter"
import {
  GROUP_TYPES,
  SCHEMA_VERSION,
  type Graph,
  type GraphEdge,
  type GraphGroup,
  type GraphNode,
  type GroupType,
  type NodeKind,
} from "./schema"
import { GROUP_CATALOG } from "./catalog"

export function newId(prefix: string) {
  return `${prefix}_${crypto.randomUUID()}`
}

export function createNode(
  kind: NodeKind,
  position: { x: number; y: number },
  overrides: Partial<Omit<GraphNode, "kind" | "position">> = {},
): GraphNode {
  const entry = CATALOG[kind]
  return {
    id: newId("node"),
    kind,
    label: entry.label,
    position: { x: snap(position.x), y: snap(position.y) },
    props: { ...entry.defaultProps },
    ...overrides,
  }
}

export function createGroup(
  type: GroupType,
  position: { x: number; y: number },
  overrides: Partial<Omit<GraphGroup, "type" | "position">> = {},
): GraphGroup {
  return {
    id: newId("group"),
    type,
    label: GROUP_CATALOG[type].label,
    position: { x: snap(position.x), y: snap(position.y) },
    size: { width: 480, height: 320 },
    ...overrides,
  }
}

export function createEdge(
  source: string,
  target: string,
  overrides: Partial<Omit<GraphEdge, "source" | "target">> = {},
): GraphEdge {
  return {
    id: newId("edge"),
    source,
    target,
    protocol: "https",
    async: false,
    ...overrides,
  }
}

export function isGroupType(value: string): value is GroupType {
  return (GROUP_TYPES as readonly string[]).includes(value)
}

export function emptyGraph(): Graph {
  return {
    schemaVersion: SCHEMA_VERSION,
    nodes: [],
    groups: [],
    edges: [],
    document: "",
  }
}
