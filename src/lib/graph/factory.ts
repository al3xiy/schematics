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
  rectangle: { width: 240, height: 144 },
  ellipse: { width: 176, height: 112 },
  diamond: { width: 192, height: 112 },
  cylinder: { width: 192, height: 112 },
  hexagon: { width: 208, height: 112 },
  document: { width: 192, height: 128 },
  parallelogram: { width: 224, height: 112 },
  line: { width: 160, height: 16 },
  arrow: { width: 160, height: 16 },
  freehand: { width: 160, height: 96 },
  text: { width: 240, height: 48 },
  icon: { width: 72, height: 72 },
  section: { width: 320, height: 208 },
  comment: { width: 228, height: 112 },
  code: { width: 320, height: 160 },
  image: { width: 320, height: 200 },
  device: { width: 288, height: 208 },
  table: { width: 224, height: 176 },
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
