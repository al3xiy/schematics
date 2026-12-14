import { CATALOG } from "@/lib/graph/catalog"
import type {
  EdgeProtocol,
  GraphEdge,
  GraphGroup,
  GraphNode,
  GroupType,
  NodeKind,
  NodeProps,
} from "@/lib/graph/schema"

export function tn(
  id: string,
  kind: NodeKind,
  label: string,
  x: number,
  y: number,
  props: Partial<NodeProps> = {},
  parentId?: string,
): GraphNode {
  return {
    id,
    kind,
    label,
    position: { x, y },
    parentId,
    props: { ...CATALOG[kind].defaultProps, ...props },
  }
}

export function te(
  id: string,
  source: string,
  target: string,
  options: {
    protocol?: EdgeProtocol
    async?: boolean
    label?: string
  } = {},
): GraphEdge {
  return {
    id,
    source,
    target,
    protocol: options.protocol ?? "https",
    async: options.async ?? false,
    label: options.label,
  }
}

export function tg(
  id: string,
  type: GroupType,
  label: string,
  x: number,
  y: number,
  width: number,
  height: number,
): GraphGroup {
  return { id, type, label, position: { x, y }, size: { width, height } }
}
