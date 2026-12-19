import { CATALOG } from "./catalog"
import { snap } from "./flow-adapter"
import {
  GROUP_TYPES,
  SCHEMA_VERSION,
  type AnnotationDevice,
  type AnnotationKind,
  type Graph,
  type GraphAnnotation,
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

export const ANNOTATION_DEFAULT_SIZE: Record<AnnotationKind, { width: number; height: number }> = {
  rectangle: { width: 128, height: 64 },
  ellipse: { width: 96, height: 96 },
  diamond: { width: 112, height: 80 },
  cylinder: { width: 112, height: 64 },
  hexagon: { width: 128, height: 64 },
  document: { width: 112, height: 72 },
  parallelogram: { width: 128, height: 64 },
  line: { width: 96, height: 16 },
  arrow: { width: 96, height: 16 },
  freehand: { width: 96, height: 64 },
  text: { width: 112, height: 32 },
  icon: { width: 40, height: 40 },
  section: { width: 224, height: 144 },
  comment: { width: 176, height: 80 },
  code: { width: 224, height: 112 },
  image: { width: 224, height: 144 },
  device: { width: 192, height: 128 },
  table: { width: 208, height: 128 },
  breakdown: { width: 480, height: 84 },
}

export function createAnnotation(
  kind: AnnotationKind,
  position: { x: number; y: number },
  overrides: Partial<Omit<GraphAnnotation, "kind" | "position">> = {},
): GraphAnnotation {
  const defaults = ANNOTATION_DEFAULT_SIZE[kind]
  const defaultText =
    kind === "text"
      ? "Text"
      : kind === "comment"
        ? "Add a comment"
        : kind === "section"
          ? "Section"
          : kind === "code"
            ? "// code"
            : undefined
  return {
    id: newId("annotation"),
    kind,
    position: { x: snap(position.x), y: snap(position.y) },
    size: { width: snap(defaults.width), height: snap(defaults.height) },
    ...(defaultText ? { text: defaultText } : {}),
    ...(kind === "text" ? { fontSize: 14 } : {}),
    ...(kind === "icon" ? { icon: "server" } : {}),
    ...(kind === "device" ? { device: "browser" as AnnotationDevice } : {}),
    ...(kind === "code" ? { language: "text" } : {}),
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
    annotations: [],
    document: "",
  }
}
