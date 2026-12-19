import { z } from "zod"

export const SCHEMA_VERSION = 1 as const

/** Node kinds used by the Eraser-style diagram generation pipeline. */
export const FLOW_NODE_KINDS = [
  "start",
  "step",
  "decision",
  "end",
  "failure",
  "store",
  "external",
  "actor",
] as const
export const FlowNodeKind = z.enum(FLOW_NODE_KINDS)
export type FlowNodeKind = z.infer<typeof FlowNodeKind>

export const NODE_KINDS = [
  "client",
  "cdn",
  "load-balancer",
  "reverse-proxy",
  "api-gateway",
  "backend",
  "auth-service",
  "database",
  "cache",
  "queue",
  "worker",
  "object-storage",
  "vector-db",
  "llm-gateway",
  "inference-server",
  "monitoring",
  "external-service",
  "trigger",
  "search-api",
  "llm-provider",
  "email",
  "inbox",
  ...FLOW_NODE_KINDS,
] as const
export const NodeKind = z.enum(NODE_KINDS)
export type NodeKind = z.infer<typeof NodeKind>

export const ScaleTier = z.enum(["prototype", "10k", "1m", "100m"])
export type ScaleTier = z.infer<typeof ScaleTier>

export const SCALE_TIER_LABELS: Record<ScaleTier, string> = {
  prototype: "Prototype",
  "10k": "10k users",
  "1m": "1m users",
  "100m": "100m users",
}

export const ELEMENT_COLORS = [
  "blue",
  "green",
  "yellow",
  "orange",
  "purple",
  "red",
  "white",
] as const
export const ElementColor = z.enum(ELEMENT_COLORS)
export type ElementColor = z.infer<typeof ElementColor>

export const NodeProps = z
  .object({
    replicas: z.number().int().min(1).default(1),
    region: z.string().optional(),
    technology: z.string().optional(),
    stateful: z.boolean().optional(),
    authRequired: z.boolean().optional(),
    rateLimited: z.boolean().optional(),
    hasDeadLetterQueue: z.boolean().optional(),
    maxQueueLength: z.number().int().positive().optional(),
    backupEnabled: z.boolean().optional(),
    autoscaling: z.boolean().optional(),
    gpu: z.string().optional(),
    notes: z.string().max(500).optional(),
  })
  .default({ replicas: 1 })
export type NodeProps = z.infer<typeof NodeProps>

export const GraphNode = z.object({
  id: z.string(),
  kind: NodeKind,
  label: z.string().min(1).max(60),
  /** Secondary line for generated flow nodes (technology, action detail). */
  detail: z.string().max(160).optional(),
  /** Optional Lucide icon name for generated flow nodes. */
  icon: z.string().max(80).optional(),
  position: z.object({ x: z.number(), y: z.number() }),
  parentId: z.string().optional(),
  color: ElementColor.optional(),
  props: NodeProps,
})
export type GraphNode = z.infer<typeof GraphNode>

export const GROUP_TYPES = [
  "container",
  "vpc",
  "kubernetes-cluster",
  "region",
  "public-zone",
  "private-zone",
] as const
export const GroupType = z.enum(GROUP_TYPES)
export type GroupType = z.infer<typeof GroupType>

export const GraphTier = z.enum([
  "client",
  "frontend",
  "backend",
  "data",
  "external",
])
export type GraphTier = z.infer<typeof GraphTier>

export const GraphGroup = z.object({
  id: z.string(),
  type: GroupType,
  label: z.string().min(1).max(60),
  position: z.object({ x: z.number(), y: z.number() }),
  size: z.object({ width: z.number(), height: z.number() }),
  parentId: z.string().optional(),
  color: ElementColor.optional(),
  /** Architecture tier column classification. */
  tier: GraphTier.optional(),
  /** Marks the outer architecture frame or a tier column group. */
  role: z.enum(["frame", "tier"]).optional(),
})
export type GraphGroup = z.infer<typeof GraphGroup>

export const EDGE_PROTOCOLS = [
  "https",
  "http",
  "grpc",
  "websocket",
  "sql",
  "tcp",
  "amqp",
  "kafka",
  "other",
] as const
export const EdgeProtocol = z.enum(EDGE_PROTOCOLS)
export type EdgeProtocol = z.infer<typeof EdgeProtocol>

export const AnnotationPoint = z.object({
  x: z.number(),
  y: z.number(),
})
export type AnnotationPoint = z.infer<typeof AnnotationPoint>

export const GraphEdge = z.object({
  id: z.string(),
  source: z.string(),
  target: z.string(),
  protocol: EdgeProtocol.default("https"),
  async: z.boolean().default(false),
  label: z.string().max(60).optional(),
  sourceHandle: z.string().max(30).optional(),
  targetHandle: z.string().max(30).optional(),
  color: ElementColor.optional(),
  strokeStyle: z.enum(["solid", "dashed", "dotted"]).optional(),
  freeform: z.boolean().optional(),
  arrowEnd: z.boolean().optional(),
  /** ELK-computed orthogonal route in absolute canvas coordinates. */
  routing: z.array(AnnotationPoint).optional(),
})
export type GraphEdge = z.infer<typeof GraphEdge>

export const ANNOTATION_KINDS = [
  "rectangle",
  "ellipse",
  "diamond",
  "cylinder",
  "hexagon",
  "document",
  "parallelogram",
  "line",
  "arrow",
  "freehand",
  "text",
  "icon",
  "section",
  "comment",
  "code",
  "image",
  "device",
  "table",
  "breakdown",
] as const
export const AnnotationKind = z.enum(ANNOTATION_KINDS)
export type AnnotationKind = z.infer<typeof AnnotationKind>

export const AnnotationDevice = z.enum(["browser", "phone", "tablet"])
export type AnnotationDevice = z.infer<typeof AnnotationDevice>

export const GraphAnnotation = z.object({
  id: z.string(),
  kind: AnnotationKind,
  position: z.object({ x: z.number(), y: z.number() }),
  size: z.object({ width: z.number(), height: z.number() }),
  /** Relative points for line, arrow and freehand annotations. */
  points: z.array(AnnotationPoint).optional(),
  text: z.string().max(20_000).optional(),
  color: ElementColor.optional(),
  icon: z.string().max(80).optional(),
  src: z.string().max(5_000_000).optional(),
  language: z.string().max(40).optional(),
  device: AnnotationDevice.optional(),
  fontSize: z.number().min(8).max(120).optional(),
  strokeStyle: z.enum(["solid", "dashed", "dotted"]).optional(),
  /** Numbered architecture breakdown steps (kind === "breakdown"). */
  steps: z.array(z.string().max(500)).max(10).optional(),
  columns: z
    .array(
      z.object({
        name: z.string().max(60),
        type: z.string().max(40),
        key: z.string().max(20).optional(),
      }),
    )
    .optional(),
})
export type GraphAnnotation = z.infer<typeof GraphAnnotation>

export const DiagramMeta = z.object({
  type: z.enum(["flowchart", "architecture", "sequence", "erd"]),
  direction: z.enum(["right", "down"]),
  assumptions: z.array(z.string().max(240)).max(12).default([]),
})
export type DiagramMeta = z.infer<typeof DiagramMeta>

export const Graph = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  nodes: z.array(GraphNode),
  groups: z.array(GraphGroup).default([]),
  edges: z.array(GraphEdge),
  /** Free-form drawing layer: shapes, arrows, text, icons, sections, comments. */
  annotations: z.array(GraphAnnotation).optional(),
  /** Free-form markdown document shown in Document / Both views. */
  document: z.string().max(50_000).optional(),
  /** Metadata from the Eraser-style diagram generation pipeline. */
  diagram: DiagramMeta.optional(),
})
export type Graph = z.infer<typeof Graph>

/** LLM output: everything except coordinates, group sizes and schema version. */
export const GeneratedNode = GraphNode.omit({ position: true })
export const GeneratedGroup = GraphGroup.omit({ position: true, size: true })
export const GeneratedGraph = z.object({
  nodes: z.array(GeneratedNode),
  groups: z.array(GeneratedGroup).default([]),
  edges: z.array(GraphEdge),
  document: z.string().max(50_000).optional(),
})
export type GeneratedGraph = z.infer<typeof GeneratedGraph>

/**
 * Wire schema for providers with strict structured outputs (Groq).
 * Every property is required and every object is strict, because Groq rejects
 * optional keys and objects without `additionalProperties: false`. The model
 * fills placeholders (empty string, 0, false) and `normaliseLlmGraph` removes
 * them before normal validation.
 */
export const LlmColor = z.enum([...ELEMENT_COLORS, "auto"])
export type LlmColor = z.infer<typeof LlmColor>

export const LlmNodeProps = z
  .object({
    replicas: z.number().int().min(1).max(1000),
    region: z.string().max(60),
    technology: z.string().max(60),
    stateful: z.boolean(),
    authRequired: z.boolean(),
    rateLimited: z.boolean(),
    hasDeadLetterQueue: z.boolean(),
    maxQueueLength: z.number().int().min(0).max(1_000_000_000),
    backupEnabled: z.boolean(),
    autoscaling: z.boolean(),
    gpu: z.string().max(60),
    notes: z.string().max(500),
  })
  .strict()

export const LlmGeneratedNode = z
  .object({
    id: z.string().min(1).max(120),
    kind: NodeKind,
    label: z.string().min(1).max(60),
    parentId: z.string().max(120),
    color: LlmColor,
    props: LlmNodeProps,
  })
  .strict()

export const LlmGeneratedGroup = z
  .object({
    id: z.string().min(1).max(120),
    type: GroupType,
    label: z.string().min(1).max(60),
    parentId: z.string().max(120),
    color: LlmColor,
  })
  .strict()

export const LlmGeneratedEdge = z
  .object({
    id: z.string().min(1).max(120),
    source: z.string().min(1).max(120),
    target: z.string().min(1).max(120),
    protocol: EdgeProtocol,
    async: z.boolean(),
    label: z.string().max(60),
  })
  .strict()

export const LlmGeneratedGraph = z
  .object({
    title: z.string().min(1).max(120),
    summary: z.string().min(1).max(600),
    assumptions: z.array(z.string().min(1).max(240)).max(12),
    nodes: z.array(LlmGeneratedNode),
    groups: z.array(LlmGeneratedGroup),
    edges: z.array(LlmGeneratedEdge),
  })
  .strict()
export type LlmGeneratedGraph = z.infer<typeof LlmGeneratedGraph>

const cleanText = (value: string) => {
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : undefined
}

const normaliseColor = (value: LlmColor): ElementColor | undefined =>
  value === "auto" ? undefined : value

/** Converts the strict LLM shape into the normal GeneratedGraph shape. */
export function normaliseLlmGraph(input: LlmGeneratedGraph): GeneratedGraph {
  return {
    nodes: input.nodes.map((node) => ({
      id: node.id,
      kind: node.kind,
      label: node.label,
      parentId: cleanText(node.parentId),
      color: normaliseColor(node.color),
      props: {
        replicas: Math.min(64, Math.max(1, node.props.replicas)),
        region: cleanText(node.props.region),
        technology: cleanText(node.props.technology),
        stateful: node.props.stateful || undefined,
        authRequired: node.props.authRequired || undefined,
        rateLimited: node.props.rateLimited || undefined,
        hasDeadLetterQueue: node.props.hasDeadLetterQueue || undefined,
        maxQueueLength:
          node.props.maxQueueLength > 0 ? node.props.maxQueueLength : undefined,
        backupEnabled: node.props.backupEnabled || undefined,
        autoscaling: node.props.autoscaling || undefined,
        gpu: cleanText(node.props.gpu),
        notes: cleanText(node.props.notes),
      },
    })),
    groups: input.groups.map((group) => ({
      id: group.id,
      type: group.type,
      label: group.label,
      parentId: cleanText(group.parentId),
      color: normaliseColor(group.color),
    })),
    edges: input.edges.map((edge) => ({
      id: edge.id,
      source: edge.source,
      target: edge.target,
      protocol: edge.protocol,
      async: edge.async,
      label: cleanText(edge.label),
    })),
  }
}

export const emptyGraph = (): Graph => ({
  schemaVersion: SCHEMA_VERSION,
  nodes: [],
  groups: [],
  edges: [],
})

export function isNodeKind(value: string): value is NodeKind {
  return (NODE_KINDS as readonly string[]).includes(value)
}

export function isFlowNodeKind(value: string): value is FlowNodeKind {
  return (FLOW_NODE_KINDS as readonly string[]).includes(value)
}
