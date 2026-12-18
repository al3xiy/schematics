"use client"

import type { NodeProps } from "@xyflow/react"
import { DynamicIcon, iconNames, type IconName } from "lucide-react/dynamic"

import type { AnnotationFlowNode } from "@/lib/graph/flow-adapter"
import type { ElementColor, GraphAnnotation } from "@/lib/graph/schema"

const COLOR_HEX: Record<ElementColor, string> = {
  blue: "#4b8df8",
  green: "#35b56f",
  yellow: "#dfb143",
  orange: "#ef8b3c",
  purple: "#a273f5",
  red: "#ef6b6b",
  white: "#c9ced8",
}

const LUCIDE_NAMES = new Set<string>(iconNames)

export function annotationColor(annotation: GraphAnnotation): string {
  return COLOR_HEX[annotation.color ?? "white"] ?? COLOR_HEX.white
}

function pointsFor(annotation: GraphAnnotation) {
  const w = annotation.size.width
  const h = annotation.size.height
  if (annotation.points && annotation.points.length >= 2) return annotation.points
  return [
    { x: 0, y: h / 2 },
    { x: w, y: h / 2 },
  ]
}

function ArrowHead({
  points,
  color,
}: {
  points: { x: number; y: number }[]
  color: string
}) {
  const last = points[points.length - 1]
  const prev = points[points.length - 2]
  if (!last || !prev) return null
  const angle = Math.atan2(last.y - prev.y, last.x - prev.x)
  const size = 10
  const spread = 0.5
  const p1 = {
    x: last.x - size * Math.cos(angle - spread),
    y: last.y - size * Math.sin(angle - spread),
  }
  const p2 = {
    x: last.x - size * Math.cos(angle + spread),
    y: last.y - size * Math.sin(angle + spread),
  }
  return (
    <polygon
      points={`${last.x},${last.y} ${p1.x},${p1.y} ${p2.x},${p2.y}`}
      fill={color}
    />
  )
}

function ShapeSvg({ annotation }: { annotation: GraphAnnotation }) {
  const w = annotation.size.width
  const h = annotation.size.height
  const color = annotationColor(annotation)
  const dash =
    annotation.strokeStyle === "dashed"
      ? "6 5"
      : annotation.strokeStyle === "dotted"
        ? "2 4"
        : undefined
  const common = {
    fill: color,
    fillOpacity: 0.08,
    stroke: color,
    strokeWidth: 1.5,
    strokeDasharray: dash,
  }
  const pad = 1.5

  switch (annotation.kind) {
    case "rectangle":
      return <rect x={pad} y={pad} width={w - pad * 2} height={h - pad * 2} rx={8} {...common} />
    case "ellipse":
      return (
        <ellipse
          cx={w / 2}
          cy={h / 2}
          rx={Math.max(2, w / 2 - pad)}
          ry={Math.max(2, h / 2 - pad)}
          {...common}
        />
      )
    case "diamond":
      return (
        <polygon
          points={`${w / 2},${pad} ${w - pad},${h / 2} ${w / 2},${h - pad} ${pad},${h / 2}`}
          {...common}
        />
      )
    case "hexagon":
      return (
        <polygon
          points={`${h * 0.22},${pad} ${w - h * 0.22},${pad} ${w - pad},${h / 2} ${w - h * 0.22},${h - pad} ${h * 0.22},${h - pad} ${pad},${h / 2}`}
          {...common}
        />
      )
    case "parallelogram":
      return (
        <polygon
          points={`${w * 0.18},${pad} ${w - pad},${pad} ${w * 0.82},${h - pad} ${pad},${h - pad}`}
          {...common}
        />
      )
    case "document":
      return (
        <path
          d={`M ${pad} ${pad} H ${w - pad} V ${h - 14} C ${w * 0.72} ${h + 1}, ${w * 0.38} ${h - 28}, ${pad} ${h - 8} Z`}
          {...common}
        />
      )
    case "cylinder": {
      const ry = Math.min(16, h * 0.16)
      return (
        <g {...common}>
          <path
            d={`M ${pad} ${ry + pad} V ${h - ry - pad} C ${pad} ${h - pad}, ${w - pad} ${h - pad}, ${w - pad} ${h - ry - pad} V ${ry + pad} Z`}
          />
          <ellipse cx={w / 2} cy={ry + pad} rx={w / 2 - pad} ry={ry} />
        </g>
      )
    }
    default:
      return null
  }
}

function LineSvg({ annotation }: { annotation: GraphAnnotation }) {
  const points = pointsFor(annotation)
  const color = annotationColor(annotation)
  const dash =
    annotation.strokeStyle === "dashed"
      ? "6 5"
      : annotation.strokeStyle === "dotted"
        ? "2 4"
        : undefined
  const pointString = points.map((point) => `${point.x},${point.y}`).join(" ")
  if (annotation.kind === "freehand") {
    return (
      <svg className="h-full w-full overflow-visible" aria-hidden="true">
        <polyline
          points={pointString}
          fill="none"
          stroke={color}
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={dash}
        />
      </svg>
    )
  }
  const first = points[0]
  const last = points[points.length - 1]
  const labelPoint =
    first && last
      ? {
          x: (first.x + last.x) / 2,
          y: (first.y + last.y) / 2 - 6,
        }
      : null
  return (
    <svg className="h-full w-full overflow-visible" aria-hidden="true">
      <polyline
        points={pointString}
        fill="none"
        stroke={color}
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeDasharray={dash}
      />
      {annotation.kind === "arrow" ? <ArrowHead points={points} color={color} /> : null}
      {annotation.text && labelPoint ? (
        <text
          x={labelPoint.x}
          y={labelPoint.y}
          textAnchor="middle"
          fill="#d7dbe2"
          fontSize={10}
          fontFamily="inherit"
          stroke="#131417"
          strokeWidth={4}
          paintOrder="stroke"
        >
          {annotation.text}
        </text>
      ) : null}
    </svg>
  )
}

function TableAnnotation({ annotation }: { annotation: GraphAnnotation }) {
  const color = annotationColor(annotation)
  const columns = annotation.columns ?? []
  return (
    <div className="flex h-full w-full flex-col overflow-hidden rounded-lg border border-rule-strong bg-[#1b1d21] shadow-lg">
      <div
        className="flex shrink-0 items-center justify-between border-b px-3 py-2"
        style={{ borderColor: color, background: `${color}14` }}
      >
        <span className="truncate text-[12px] font-medium text-ink">
          {annotation.text || "Table"}
        </span>
        <span
          className="ml-2 h-2 w-2 shrink-0 rounded-full"
          style={{ background: color }}
        />
      </div>
      <div className="min-h-0 flex-1 overflow-hidden">
        {columns.length > 0 ? (
          columns.map((column, index) => (
            <div
              key={`${column.name}-${index}`}
              className="flex items-center justify-between gap-2 border-b border-rule/60 px-3 py-[5px] text-[10.5px] leading-4 last:border-b-0"
            >
              <span className="min-w-0 truncate text-ink">{column.name}</span>
              <span className="flex shrink-0 items-center gap-1.5 text-graphite">
                <span>{column.type}</span>
                {column.key ? (
                  <span className="rounded-sm bg-elevated px-1 text-[9px] text-node-blue">
                    {column.key}
                  </span>
                ) : null}
              </span>
            </div>
          ))
        ) : (
          <div className="p-3 text-[11px] text-graphite">No columns</div>
        )}
      </div>
    </div>
  )
}

function DeviceFrame({ annotation }: { annotation: GraphAnnotation }) {
  const device = annotation.device ?? "browser"
  const color = annotationColor(annotation)
  if (device === "phone") {
    return (
      <div
        className="relative flex h-full w-full flex-col rounded-[22px] border-2 p-2"
        style={{ borderColor: color, background: "#191b1f" }}
      >
        <div className="mx-auto mb-1.5 h-1.5 w-12 rounded-full bg-white/20" />
        <div className="flex-1 rounded-[14px] border border-white/5 bg-black/20" />
      </div>
    )
  }
  if (device === "tablet") {
    return (
      <div
        className="flex h-full w-full flex-col rounded-2xl border-2 p-3"
        style={{ borderColor: color, background: "#191b1f" }}
      >
        <div className="flex-1 rounded-lg border border-white/5 bg-black/20" />
      </div>
    )
  }
  return (
    <div
      className="flex h-full w-full flex-col overflow-hidden rounded-xl border"
      style={{ borderColor: color, background: "#191b1f" }}
    >
      <div className="flex h-7 shrink-0 items-center gap-1.5 border-b border-white/10 px-2.5">
        <span className="h-2 w-2 rounded-full bg-node-red/80" />
        <span className="h-2 w-2 rounded-full bg-node-yellow/80" />
        <span className="h-2 w-2 rounded-full bg-node-green/80" />
        <span className="ml-2 h-3 flex-1 rounded bg-white/5" />
      </div>
      <div className="flex-1 bg-black/10" />
    </div>
  )
}

export function AnnotationNode({ data }: NodeProps<AnnotationFlowNode>) {
  const annotation = data.annotation
  const color = annotationColor(annotation)
  const isShape = [
    "rectangle",
    "ellipse",
    "diamond",
    "cylinder",
    "hexagon",
    "document",
    "parallelogram",
  ].includes(annotation.kind)

  if (annotation.kind === "section") {
    return (
      <div
        className="annotation-section h-full w-full rounded-xl border border-dashed"
        style={{ borderColor: color, background: "rgba(255,255,255,0.015)" }}
      >
        <span className="absolute top-2.5 left-3 flex items-center gap-1.5 text-[11px] font-medium text-ink/90">
          {annotation.text || "Section"}
        </span>
      </div>
    )
  }

  if (annotation.kind === "comment") {
    return (
      <div className="flex h-full w-full flex-col rounded-xl border border-rule-strong bg-elevated p-3 shadow-lg">
        <div className="mb-1.5 flex items-center gap-2">
          <span
            className="flex h-5 w-5 items-center justify-center rounded-full text-[9px] font-medium text-white"
            style={{ background: color }}
          >
            A
          </span>
          <span className="text-[11px] font-medium text-ink">Comment</span>
          <span className="ml-auto text-[10px] text-graphite">You</span>
        </div>
        <p className="min-h-0 flex-1 overflow-hidden text-[12px] leading-5 whitespace-pre-wrap text-ink">
          {annotation.text || "Add a comment"}
        </p>
      </div>
    )
  }

  if (annotation.kind === "text") {
    return (
      <div
        className="flex h-full w-full items-center whitespace-pre-wrap text-ink"
        style={{ fontSize: annotation.fontSize ?? 16, lineHeight: 1.3, fontWeight: 400 }}
      >
        {annotation.text || "Text"}
      </div>
    )
  }

  if (annotation.kind === "icon") {
    const name = annotation.icon && LUCIDE_NAMES.has(annotation.icon) ? annotation.icon : "circle"
    const size = Math.max(20, Math.min(annotation.size.width, annotation.size.height) - 8)
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-center">
        <span style={{ color }}>
          <DynamicIcon
            name={name as IconName}
            size={size}
            strokeWidth={1.25}
            aria-hidden="true"
          />
        </span>
        {annotation.text ? (
          <span className="max-w-full truncate text-[11px] leading-4 text-graphite">
            {annotation.text}
          </span>
        ) : null}
      </div>
    )
  }

  if (annotation.kind === "code") {
    return (
      <div className="flex h-full w-full flex-col overflow-hidden rounded-xl border border-rule-strong bg-[#0f1114]">
        <div className="flex h-7 shrink-0 items-center justify-between border-b border-rule px-3">
          <span className="text-[10px] font-medium tracking-wide text-graphite uppercase">
            Code
          </span>
          <span className="text-[10px] text-graphite">{annotation.language ?? "text"}</span>
        </div>
        <pre
          className="min-h-0 flex-1 overflow-hidden p-3 text-[11px] leading-5 whitespace-pre-wrap text-ink"
          style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" }}
        >
          {annotation.text || "// code"}
        </pre>
      </div>
    )
  }

  if (annotation.kind === "image") {
    return (
      <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-xl border border-rule-strong bg-elevated">
        {annotation.src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={annotation.src}
            alt={annotation.text || "Inserted image"}
            className="h-full w-full object-cover"
            draggable={false}
          />
        ) : (
          <span className="text-[12px] text-graphite">Image</span>
        )}
      </div>
    )
  }

  if (annotation.kind === "device") {
    return <DeviceFrame annotation={annotation} />
  }

  if (annotation.kind === "table") {
    return <TableAnnotation annotation={annotation} />
  }

  if (isShape) {
    return (
      <div className="relative h-full w-full">
        <svg
          className="absolute inset-0 h-full w-full overflow-visible"
          aria-hidden="true"
        >
          <ShapeSvg annotation={annotation} />
        </svg>
        {annotation.text ? (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-3 text-center text-[12px] leading-4 whitespace-pre-wrap text-ink">
            {annotation.text}
          </div>
        ) : null}
      </div>
    )
  }

  return (
    <div className="annotation-line h-full w-full">
      <LineSvg annotation={annotation} />
    </div>
  )
}
