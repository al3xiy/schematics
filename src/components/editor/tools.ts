import type { AnnotationDevice } from "@/lib/graph/schema"

export type ShapeKind =
  | "rectangle"
  | "ellipse"
  | "diamond"
  | "cylinder"
  | "hexagon"
  | "document"
  | "parallelogram"

export type CanvasTool =
  | "select"
  | ShapeKind
  | "line"
  | "arrow"
  | "freehand"
  | "text"
  | "icon"
  | "section"
  | "comment"
  | "device"

export interface ToolOptions {
  icon?: string
  device?: AnnotationDevice
}

export const SHAPE_OPTIONS: { kind: ShapeKind; label: string }[] = [
  { kind: "rectangle", label: "Rectangle" },
  { kind: "ellipse", label: "Ellipse" },
  { kind: "diamond", label: "Diamond" },
  { kind: "cylinder", label: "Cylinder" },
  { kind: "hexagon", label: "Hexagon" },
  { kind: "document", label: "Document" },
  { kind: "parallelogram", label: "Parallelogram" },
]

export const TOOL_SHORTCUTS: Partial<Record<CanvasTool, string>> = {
  select: "V",
  rectangle: "R",
  ellipse: "O",
  arrow: "A",
  line: "L",
  freehand: "D",
  text: "T",
  icon: "I",
  section: "F",
  comment: "C",
}
