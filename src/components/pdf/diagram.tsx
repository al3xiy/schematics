import {
  G,
  Line,
  Polygon,
  Rect,
  Svg,
  Text as SvgText,
} from "@react-pdf/renderer"

import { layoutBounds } from "@/lib/graph/layout"
import { sizeForGraphNode } from "@/lib/diagram/sizing"
import {
  SCALE_TIER_LABELS,
  type Graph,
  type ScaleTier,
} from "@/lib/graph/schema"
import { truncate } from "@/lib/utils"
import { colors, PDF_FRAME, PDF_PAGE_HEIGHT, PDF_PAGE_WIDTH } from "./styles"

interface DiagramProps {
  graph: Graph
  title: string
  tier: ScaleTier
  revision: number
  savedAt: Date | string
  author: string
}

const DIAGRAM_TOP = PDF_FRAME + 36
const DIAGRAM_BOTTOM = PDF_PAGE_HEIGHT - PDF_FRAME - 112
const DIAGRAM_LEFT = PDF_FRAME + 16
const DIAGRAM_RIGHT = PDF_PAGE_WIDTH - PDF_FRAME - 16
const DIAGRAM_WIDTH = DIAGRAM_RIGHT - DIAGRAM_LEFT
const DIAGRAM_HEIGHT = DIAGRAM_BOTTOM - DIAGRAM_TOP

function formatPdfDate(value: Date | string) {
  const date = typeof value === "string" ? new Date(value) : value
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date)
}

function wrapPdfText(text: string, maxChars: number) {
  const words = text.split(/\s+/)
  const lines: string[] = []
  let line = ""
  for (const word of words) {
    const next = line ? `${line} ${word}` : word
    if (next.length > maxChars && line) {
      lines.push(line)
      line = word
    } else {
      line = next
    }
  }
  if (line) lines.push(line)
  return lines
}

function PdfTitleBlock({
  title,
  tier,
  revision,
  savedAt,
  author,
}: Omit<DiagramProps, "graph">) {
  const width = 320
  const height = 96
  const x = PDF_PAGE_WIDTH - PDF_FRAME - width - 8
  const y = PDF_PAGE_HEIGHT - PDF_FRAME - height - 8

  return (
    <G>
      <Rect
        x={x}
        y={y}
        width={width}
        height={height}
        fill={colors.sheet}
        stroke={colors.ruleStrong}
        strokeWidth={1}
      />
      <Line
        x1={x}
        y1={y + 44}
        x2={x + width}
        y2={y + 44}
        stroke={colors.rule}
        strokeWidth={1}
      />
      <Line
        x1={x}
        y1={y + 70}
        x2={x + width}
        y2={y + 70}
        stroke={colors.rule}
        strokeWidth={1}
      />
      <Line
        x1={x + width / 2}
        y1={y + 44}
        x2={x + width / 2}
        y2={y + 96}
        stroke={colors.rule}
        strokeWidth={1}
      />
      <SvgText
        x={x + 10}
        y={y + 27}
        fill={colors.ink}
        style={{ fontSize: 11, fontFamily: "Jost", fontWeight: 400 }}
      >
        {truncate(title, 40)}
      </SvgText>

      <SvgText
        x={x + 10}
        y={y + 59}
        fill={colors.graphite}
        style={{ fontSize: 6.5, fontFamily: "Jost" }}
      >
        Scale
      </SvgText>
      <SvgText
        x={x + 54}
        y={y + 59}
        fill={colors.ink}
        style={{ fontSize: 7.5, fontFamily: "Jost" }}
      >
        {SCALE_TIER_LABELS[tier]}
      </SvgText>

      <SvgText
        x={x + width / 2 + 10}
        y={y + 59}
        fill={colors.graphite}
        style={{ fontSize: 6.5, fontFamily: "Jost" }}
      >
        Rev
      </SvgText>
      <SvgText
        x={x + width / 2 + 36}
        y={y + 59}
        fill={colors.ink}
        style={{ fontSize: 7.5, fontFamily: "Jost" }}
      >
        {revision}
      </SvgText>

      <SvgText
        x={x + 10}
        y={y + 85}
        fill={colors.graphite}
        style={{ fontSize: 6.5, fontFamily: "Jost" }}
      >
        Saved
      </SvgText>
      <SvgText
        x={x + 52}
        y={y + 85}
        fill={colors.ink}
        style={{ fontSize: 7.5, fontFamily: "Jost" }}
      >
        {formatPdfDate(savedAt)}
      </SvgText>

      <SvgText
        x={x + width / 2 + 10}
        y={y + 85}
        fill={colors.graphite}
        style={{ fontSize: 6.5, fontFamily: "Jost" }}
      >
        Author
      </SvgText>
      <SvgText
        x={x + width / 2 + 52}
        y={y + 85}
        fill={colors.ink}
        style={{ fontSize: 7.5, fontFamily: "Jost" }}
      >
        {truncate(author, 22)}
      </SvgText>
    </G>
  )
}

/** Draws the typed graph to scale from real node positions on one page. */
export function PdfDiagram(props: DiagramProps) {
  const { graph } = props
  const bounds = layoutBounds(graph)
  const margin = 24
  const width = Math.max(bounds.width + margin * 2, 1)
  const height = Math.max(bounds.height + margin * 2, 1)
  const scale = Math.min(DIAGRAM_WIDTH / width, DIAGRAM_HEIGHT / height, 1.1)

  const offsetX =
    DIAGRAM_LEFT + (DIAGRAM_WIDTH - bounds.width * scale) / 2 - bounds.x * scale
  const offsetY =
    DIAGRAM_TOP + (DIAGRAM_HEIGHT - bounds.height * scale) / 2 - bounds.y * scale

  const nodeById = new Map(graph.nodes.map((node) => [node.id, node]))
  const nodeSize = (node: Graph["nodes"][number]) =>
    sizeForGraphNode(node, graph.diagram?.type)
  const labelSize = Math.max(5, 12.5 * scale)
  const kindSize = Math.max(4.5, 11 * scale)
  const edgeWidth = Math.max(0.5, 1 * scale)

  return (
    <>
      <Svg width={PDF_PAGE_WIDTH} height={PDF_PAGE_HEIGHT}>
        {graph.groups.map((group) => {
          const x = group.position.x * scale + offsetX
          const y = group.position.y * scale + offsetY
          const groupWidth = group.size.width * scale
          const groupHeight = group.size.height * scale
          const isFrame = group.role === "frame"
          const tierFill: Record<string, string> = {
            frontend: "#eef3fb",
            backend: "#f3effc",
            data: "#edf8f1",
            client: "#f3f4f5",
            external: "#fdf3ea",
          }
          return (
            <G key={group.id}>
              <Rect
                x={x}
                y={y}
                width={groupWidth}
                height={groupHeight}
                rx={isFrame ? 5 : group.tier ? 2 : 0}
                fill={group.tier ? (tierFill[group.tier] ?? colors.sheet) : "none"}
                fillOpacity={group.tier ? 1 : undefined}
                stroke={colors.ruleStrong}
                strokeWidth={Math.max(0.6, edgeWidth)}
                strokeDasharray={isFrame || group.tier ? undefined : "4 4"}
              />
              {!isFrame ? (
                <>
                  <Rect
                    x={x + 4}
                    y={y - 3.5}
                    width={Math.min(groupWidth - 8, group.label.length * 3.6 + 8)}
                    height={9}
                    fill={colors.sheet}
                  />
                  <SvgText
                    x={x + 6}
                    y={y + 4}
                    fill={colors.graphite}
                    style={{ fontSize: Math.max(5, 8.5 * scale), fontFamily: "Jost" }}
                  >
                    {truncate(group.label, 32)}
                  </SvgText>
                </>
              ) : null}
              {isFrame ? (
                <SvgText
                  x={x + 10}
                  y={y + 6}
                  fill={colors.ink}
                  style={{ fontSize: Math.max(5, 8.5 * scale), fontFamily: "Jost", fontWeight: 500 }}
                >
                  {truncate(group.label, 48)}
                </SvgText>
              ) : null}
            </G>
          )
        })}

        {graph.edges.map((edge) => {
          const source = nodeById.get(edge.source)
          const target = nodeById.get(edge.target)
          if (!source || !target) return null

          const points =
            edge.routing && edge.routing.length >= 2
              ? edge.routing.map((point) => ({
                  x: point.x * scale + offsetX,
                  y: point.y * scale + offsetY,
                }))
              : (() => {
                  const sourceSize = nodeSize(source)
                  const targetSize = nodeSize(target)
                  const sourceCenter = {
                    x: source.position.x * scale + offsetX + (sourceSize.width * scale) / 2,
                    y: source.position.y * scale + offsetY + (sourceSize.height * scale) / 2,
                  }
                  const targetCenter = {
                    x: target.position.x * scale + offsetX + (targetSize.width * scale) / 2,
                    y: target.position.y * scale + offsetY + (targetSize.height * scale) / 2,
                  }
                  const forward = targetCenter.x >= sourceCenter.x
                  return [
                    {
                      x: forward
                        ? sourceCenter.x + (sourceSize.width * scale) / 2
                        : sourceCenter.x - (sourceSize.width * scale) / 2,
                      y: sourceCenter.y,
                    },
                    {
                      x: forward
                        ? targetCenter.x - (targetSize.width * scale) / 2
                        : targetCenter.x + (targetSize.width * scale) / 2,
                      y: targetCenter.y,
                    },
                  ]
                })()
          const end = points[points.length - 1]
          const previous = points[points.length - 2] ?? end
          const angle = Math.atan2(end.y - previous.y, end.x - previous.x)
          const arrow = Math.max(3, 5 * scale)
          const p1 = {
            x: end.x - arrow * Math.cos(angle - 0.5),
            y: end.y - arrow * Math.sin(angle - 0.5),
          }
          const p2 = {
            x: end.x - arrow * Math.cos(angle + 0.5),
            y: end.y - arrow * Math.sin(angle + 0.5),
          }

          return (
            <G key={edge.id}>
              {points.slice(1).map((point, index) => (
                <Line
                  key={index}
                  x1={points[index].x}
                  y1={points[index].y}
                  x2={point.x}
                  y2={point.y}
                  stroke={colors.ink}
                  strokeWidth={edgeWidth}
                  strokeOpacity={0.7}
                  strokeDasharray={edge.async ? "3 3" : undefined}
                />
              ))}
              <Polygon
                points={`${end.x},${end.y} ${p1.x},${p1.y} ${p2.x},${p2.y}`}
                fill={colors.ink}
                fillOpacity={0.7}
              />
            </G>
          )
        })}

        {graph.nodes.map((node) => {
          const x = node.position.x * scale + offsetX
          const y = node.position.y * scale + offsetY
          const size = nodeSize(node)
          const nodeWidth = size.width * scale
          const nodeHeight = size.height * scale
          const showKind = nodeHeight >= 18 && Boolean(node.detail)
          const labelY = showKind ? y + nodeHeight * 0.38 : y + nodeHeight * 0.58
          return (
            <G key={node.id}>
              {node.kind === "actor" && graph.diagram?.type === "architecture" ? null : (
                <Rect
                  x={x}
                  y={y}
                  width={nodeWidth}
                  height={nodeHeight}
                  fill={colors.sheet}
                  stroke={colors.ruleStrong}
                  strokeWidth={Math.max(0.5, edgeWidth)}
                  rx={1.5}
                />
              )}
              <SvgText
                x={x + Math.max(3, 8 * scale)}
                y={labelY}
                fill={colors.ink}
                style={{
                  fontSize: labelSize,
                  fontFamily: "Jost",
                  fontWeight: 400,
                }}
              >
                {truncate(node.label, Math.max(12, Math.round(30 / Math.max(scale, 0.35))))}
              </SvgText>
              {showKind && node.detail ? (
                <SvgText
                  x={x + Math.max(3, 8 * scale)}
                  y={y + nodeHeight * 0.7}
                  fill={colors.graphite}
                  style={{ fontSize: kindSize, fontFamily: "Jost" }}
                >
                  {truncate(node.detail, 42)}
                </SvgText>
              ) : null}
              {node.props.replicas > 1 ? (
                <SvgText
                  x={x + nodeWidth - Math.max(10, 14 * scale)}
                  y={y - 2}
                  fill={colors.ink}
                  style={{ fontSize: Math.max(4.5, kindSize), fontFamily: "Jost" }}
                >
                  {`×${node.props.replicas}`}
                </SvgText>
              ) : null}
            </G>
          )
        })}

        {(graph.annotations ?? [])
          .filter((annotation) => annotation.kind === "breakdown")
          .map((annotation) => {
            const width = annotation.size.width * scale
            const height = annotation.size.height * scale
            const x = annotation.position.x * scale + offsetX
            const y = annotation.position.y * scale + offsetY
            const fontSize = Math.max(4, (annotation.fontSize ?? 12) * scale)
            const lineHeight = fontSize * 1.35
            const text = `${annotation.text || "Flow"}: ${(annotation.steps ?? [])
              .map((step, index) => `${index + 1}) ${step}`)
              .join(" ")}`
            const chars = Math.max(20, Math.floor(width / (fontSize * 0.52)))
            const lines = wrapPdfText(text, chars)
            return (
              <G key={annotation.id}>
                <Rect
                  x={x}
                  y={y}
                  width={width}
                  height={height}
                  fill="none"
                />
                {lines.map((line, index) => (
                  <SvgText
                    key={index}
                    x={x}
                    y={y + fontSize + index * lineHeight}
                    fill={colors.graphite}
                    style={{ fontSize, fontFamily: "Jost" }}
                  >
                    {line}
                  </SvgText>
                ))}
              </G>
            )
          })}

        <PdfTitleBlock {...props} />
      </Svg>
    </>
  )
}
