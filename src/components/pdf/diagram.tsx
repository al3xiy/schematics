import {
  G,
  Line,
  Polygon,
  Rect,
  Svg,
  Text as SvgText,
} from "@react-pdf/renderer"

import { layoutBounds } from "@/lib/graph/layout"
import { NODE_HEIGHT, NODE_WIDTH } from "@/lib/graph/flow-adapter"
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
  const nodeWidth = NODE_WIDTH * scale
  const nodeHeight = NODE_HEIGHT * scale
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
          return (
            <G key={group.id}>
              <Rect
                x={x}
                y={y}
                width={groupWidth}
                height={groupHeight}
                fill="none"
                stroke={colors.ruleStrong}
                strokeWidth={Math.max(0.6, edgeWidth)}
                strokeDasharray="4 4"
              />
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
            </G>
          )
        })}

        {graph.edges.map((edge) => {
          const source = nodeById.get(edge.source)
          const target = nodeById.get(edge.target)
          if (!source || !target) return null

          const sourceCenter = {
            x: source.position.x * scale + offsetX + nodeWidth / 2,
            y: source.position.y * scale + offsetY + nodeHeight / 2,
          }
          const targetCenter = {
            x: target.position.x * scale + offsetX + nodeWidth / 2,
            y: target.position.y * scale + offsetY + nodeHeight / 2,
          }
          const forward = targetCenter.x >= sourceCenter.x
          const startX = forward
            ? sourceCenter.x + nodeWidth / 2
            : sourceCenter.x - nodeWidth / 2
          const endX = forward
            ? targetCenter.x - nodeWidth / 2
            : targetCenter.x + nodeWidth / 2
          const startY = sourceCenter.y
          const endY = targetCenter.y
          const arrow = Math.max(3, 5 * scale)
          const arrowPoints = forward
            ? `${endX},${endY} ${endX - arrow},${endY - arrow * 0.55} ${endX - arrow},${endY + arrow * 0.55}`
            : `${endX},${endY} ${endX + arrow},${endY - arrow * 0.55} ${endX + arrow},${endY + arrow * 0.55}`

          return (
            <G key={edge.id}>
              <Line
                x1={startX}
                y1={startY}
                x2={endX}
                y2={endY}
                stroke={colors.ink}
                strokeWidth={edgeWidth}
                strokeOpacity={0.7}
                strokeDasharray={edge.async ? "3 3" : undefined}
              />
              <Polygon points={arrowPoints} fill={colors.ink} fillOpacity={0.7} />
            </G>
          )
        })}

        {graph.nodes.map((node) => {
          const x = node.position.x * scale + offsetX
          const y = node.position.y * scale + offsetY
          const showKind = nodeHeight >= 18
          const labelY = showKind ? y + nodeHeight * 0.36 : y + nodeHeight * 0.58
          return (
            <G key={node.id}>
              <Rect
                x={x}
                y={y}
                width={nodeWidth}
                height={nodeHeight}
                fill={colors.sheet}
                stroke={colors.ruleStrong}
                strokeWidth={Math.max(0.5, edgeWidth)}
                rx={1}
              />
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
              {showKind ? (
                <SvgText
                  x={x + Math.max(3, 8 * scale)}
                  y={y + nodeHeight * 0.72}
                  fill={colors.graphite}
                  style={{ fontSize: kindSize, fontFamily: "Jost" }}
                >
                  {truncate(node.kind.replaceAll("-", " "), 24)}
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

        <PdfTitleBlock {...props} />
      </Svg>
    </>
  )
}
