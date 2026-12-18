"use client"

import {
  BaseEdge,
  EdgeLabelRenderer,
  type EdgeProps,
} from "@xyflow/react"

import type { FlowEdge } from "@/lib/graph/flow-adapter"
import type { AnnotationPoint } from "@/lib/graph/schema"

function distance(a: AnnotationPoint, b: AnnotationPoint) {
  return Math.hypot(b.x - a.x, b.y - a.y)
}

function roundedPath(points: AnnotationPoint[], radius = 8) {
  if (points.length === 0) return ""
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`
  if (points.length === 2) {
    return `M ${points[0].x} ${points[0].y} L ${points[1].x} ${points[1].y}`
  }

  const parts: string[] = [`M ${points[0].x} ${points[0].y}`]
  for (let index = 1; index < points.length - 1; index += 1) {
    const previous = points[index - 1]
    const corner = points[index]
    const next = points[index + 1]
    const incoming = distance(previous, corner)
    const outgoing = distance(corner, next)
    if (incoming < 0.01 || outgoing < 0.01) {
      parts.push(`L ${corner.x} ${corner.y}`)
      continue
    }
    const r = Math.min(radius, incoming / 2, outgoing / 2)
    const start = {
      x: corner.x - ((corner.x - previous.x) / incoming) * r,
      y: corner.y - ((corner.y - previous.y) / incoming) * r,
    }
    const end = {
      x: corner.x + ((next.x - corner.x) / outgoing) * r,
      y: corner.y + ((next.y - corner.y) / outgoing) * r,
    }
    parts.push(`L ${start.x} ${start.y}`)
    parts.push(`Q ${corner.x} ${corner.y} ${end.x} ${end.y}`)
  }
  const last = points[points.length - 1]
  parts.push(`L ${last.x} ${last.y}`)
  return parts.join(" ")
}

function labelPosition(points: AnnotationPoint[]) {
  let best: { a: AnnotationPoint; b: AnnotationPoint; length: number } | null = null
  for (let index = 1; index < points.length; index += 1) {
    const a = points[index - 1]
    const b = points[index]
    const length = distance(a, b)
    if (!best || length > best.length) best = { a, b, length }
  }
  if (!best) return null
  return { x: (best.a.x + best.b.x) / 2, y: (best.a.y + best.b.y) / 2 }
}

export function DiagramEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  data,
  markerEnd,
  style,
  selected,
  interactionWidth,
}: EdgeProps<FlowEdge>) {
  const route =
    data?.route && data.route.length >= 2
      ? data.route
      : [
          { x: sourceX, y: sourceY },
          { x: targetX, y: targetY },
        ]
  const path = roundedPath(route)
  const label = data?.label
  const labelAt = labelPosition(route)

  return (
    <>
      <BaseEdge
        id={id}
        path={path}
        markerEnd={markerEnd}
        style={style}
        interactionWidth={interactionWidth ?? 20}
      />
      {label && labelAt ? (
        <EdgeLabelRenderer>
          <div
            className={`diagram-edge-label nodrag nopan ${
              selected ? "diagram-edge-label--selected" : ""
            }`}
            style={{
              transform: `translate(-50%, -50%) translate(${labelAt.x}px, ${labelAt.y}px)`,
            }}
          >
            {label}
          </div>
        </EdgeLabelRenderer>
      ) : null}
    </>
  )
}
