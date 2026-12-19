"use client"

import { Handle, NodeResizer, Position, type NodeProps } from "@xyflow/react"
import { DynamicIcon, iconNames, type IconName } from "lucide-react/dynamic"
import { useEffect, useRef } from "react"

import { ELEMENT_COLOR_HEX } from "@/lib/graph/catalog"
import type { AnnotationFlowNode } from "@/lib/graph/flow-adapter"
import type { AnnotationKind, GraphAnnotation } from "@/lib/graph/schema"
import { useGraphStore } from "@/stores/graph-store"

const LUCIDE_NAMES = new Set<string>(iconNames)

const TEXT_KINDS: AnnotationKind[] = [
  "text",
  "section",
  "comment",
  "code",
  "icon",
  "table",
  "rectangle",
  "ellipse",
  "diamond",
  "cylinder",
  "hexagon",
  "document",
  "parallelogram",
]

const RESIZE_KINDS: AnnotationKind[] = [
  "rectangle",
  "ellipse",
  "diamond",
  "cylinder",
  "hexagon",
  "document",
  "parallelogram",
  "text",
  "icon",
  "section",
  "comment",
  "code",
  "image",
  "device",
  "table",
]

const CONNECT_KINDS: AnnotationKind[] = [
  "rectangle",
  "ellipse",
  "diamond",
  "cylinder",
  "hexagon",
  "document",
  "parallelogram",
  "text",
  "icon",
  "section",
  "comment",
  "code",
  "image",
  "device",
  "table",
]

export function annotationColor(annotation: GraphAnnotation): string {
  return ELEMENT_COLOR_HEX[annotation.color ?? "white"] ?? ELEMENT_COLOR_HEX.white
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
  const size = 8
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
    strokeWidth: 1.4,
    strokeDasharray: dash,
  }
  const pad = 1.5

  switch (annotation.kind) {
    case "rectangle":
      return <rect x={pad} y={pad} width={w - pad * 2} height={h - pad * 2} rx={7} {...common} />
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
          d={`M ${pad} ${pad} H ${w - pad} V ${h - 12} C ${w * 0.72} ${h + 1}, ${w * 0.38} ${h - 22}, ${pad} ${h - 7} Z`}
          {...common}
        />
      )
    case "cylinder": {
      const ry = Math.min(12, h * 0.16)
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
      ? { x: (first.x + last.x) / 2, y: (first.y + last.y) / 2 - 6 }
      : null
  return (
    <svg className="h-full w-full overflow-visible" aria-hidden="true">
      <polyline
        points={pointString}
        fill="none"
        stroke={color}
        strokeWidth={1.5}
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
        className="flex shrink-0 items-center justify-between border-b px-2.5 py-1.5"
        style={{ borderColor: color, background: `${color}14` }}
      >
        <span className="truncate text-[11px] font-medium text-ink">
          {annotation.text || "Table"}
        </span>
        <span className="ml-2 h-2 w-2 shrink-0 rounded-full" style={{ background: color }} />
      </div>
      <div className="min-h-0 flex-1 overflow-hidden">
        {columns.length > 0 ? (
          columns.map((column, index) => (
            <div
              key={`${column.name}-${index}`}
              className="flex items-center justify-between gap-2 border-b border-rule/60 px-2.5 py-[3px] text-[10px] leading-4 last:border-b-0"
            >
              <span className="min-w-0 truncate text-ink">{column.name}</span>
              <span className="flex shrink-0 items-center gap-1 text-graphite">
                <span>{column.type}</span>
                {column.key ? (
                  <span className="rounded-sm bg-elevated px-1 text-[8px] text-node-blue">
                    {column.key}
                  </span>
                ) : null}
              </span>
            </div>
          ))
        ) : (
          <div className="p-2 text-[10px] text-graphite">No columns</div>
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
        className="relative flex h-full w-full flex-col rounded-[18px] border-2 p-1.5"
        style={{ borderColor: color, background: "#191b1f" }}
      >
        <div className="mx-auto mb-1 h-1 w-8 rounded-full bg-white/20" />
        <div className="flex-1 rounded-[12px] border border-white/5 bg-black/20" />
      </div>
    )
  }
  if (device === "tablet") {
    return (
      <div
        className="flex h-full w-full flex-col rounded-xl border-2 p-2"
        style={{ borderColor: color, background: "#191b1f" }}
      >
        <div className="flex-1 rounded-lg border border-white/5 bg-black/20" />
      </div>
    )
  }
  return (
    <div
      className="flex h-full w-full flex-col overflow-hidden rounded-lg border"
      style={{ borderColor: color, background: "#191b1f" }}
    >
      <div className="flex h-5 shrink-0 items-center gap-1 border-b border-white/10 px-2">
        <span className="h-1.5 w-1.5 rounded-full bg-node-red/80" />
        <span className="h-1.5 w-1.5 rounded-full bg-node-yellow/80" />
        <span className="h-1.5 w-1.5 rounded-full bg-node-green/80" />
        <span className="ml-1.5 h-2 flex-1 rounded bg-white/5" />
      </div>
      <div className="flex-1 bg-black/10" />
    </div>
  )
}

function InlineEditor({
  annotation,
  className = "",
  placeholder = "Type…",
}: {
  annotation: GraphAnnotation
  className?: string
  placeholder?: string
}) {
  const ref = useRef<HTMLTextAreaElement>(null)
  const setAnnotationText = useGraphStore((state) => state.setAnnotationText)
  const setEditingAnnotation = useGraphStore((state) => state.setEditingAnnotation)
  const removeAnnotation = useGraphStore((state) => state.removeAnnotation)

  useEffect(() => {
    const node = ref.current
    if (!node) return
    const focus = () => {
      node.focus()
      node.select()
    }
    focus()
    const frame = requestAnimationFrame(focus)
    const timer = window.setTimeout(focus, 0)
    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(timer)
    }
  }, [])

  return (
    <textarea
      ref={ref}
      autoFocus
      value={annotation.text ?? ""}
      placeholder={placeholder}
      onChange={(event) => setAnnotationText(annotation.id, event.target.value)}
      onPointerDown={(event) => event.stopPropagation()}
      onPointerUp={(event) => event.stopPropagation()}
      onMouseDown={(event) => event.stopPropagation()}
      onMouseUp={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
      onBlur={() => {
        if (annotation.kind === "text" && !(annotation.text ?? "").trim()) {
          removeAnnotation(annotation.id)
        }
        setEditingAnnotation(null)
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault()
          event.currentTarget.blur()
        }
        if (event.key === "Enter" && !event.shiftKey && annotation.kind === "text") {
          event.preventDefault()
          event.currentTarget.blur()
        }
      }}
      rows={annotation.kind === "text" ? 1 : 2}
      className={`nodrag nopan h-full w-full min-h-4 resize-none overflow-hidden border-0 bg-transparent p-0 text-ink outline-none placeholder:text-graphite ${className}`}
      style={{
        fontFamily: "inherit",
        fontSize: annotation.fontSize ?? (annotation.kind === "text" ? 14 : 12),
        lineHeight: 1.35,
      }}
    />
  )
}

function Content({ annotation }: { annotation: GraphAnnotation }) {
  const editing = useGraphStore(
    (state) => state.editingAnnotationId === annotation.id,
  )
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

  if (annotation.kind === "breakdown") {
    const steps = annotation.steps ?? []
    return (
      <div className="annotation-breakdown nodrag nopan h-full w-full overflow-hidden">
        <p className="whitespace-pre-wrap">
          <span className="font-semibold text-ink">{annotation.text || "Flow"}:</span>{" "}
          {steps.map((step, index) => (
            <span key={`${index}-${step.slice(0, 12)}`}>
              {index > 0 ? " " : ""}
              {index + 1}) {step}
            </span>
          ))}
        </p>
      </div>
    )
  }

  if (annotation.kind === "section") {
    return (
      <div
        className="annotation-section h-full w-full rounded-lg border border-dashed"
        style={{ borderColor: color, background: "rgba(255,255,255,0.015)" }}
      >
        <div className="absolute top-1.5 left-2 flex w-[calc(100%-16px)] items-center gap-1.5 text-[10px] font-medium text-ink/90">
          {editing ? (
            <InlineEditor annotation={annotation} placeholder="Section label" />
          ) : (
            <span className="truncate">{annotation.text || "Section"}</span>
          )}
        </div>
      </div>
    )
  }

  if (annotation.kind === "comment") {
    return (
      <div className="flex h-full w-full flex-col rounded-lg border border-rule-strong bg-elevated p-2 shadow-lg">
        <div className="mb-1 flex items-center gap-1.5">
          <span
            className="flex h-4 w-4 items-center justify-center rounded-full text-[8px] font-medium text-white"
            style={{ background: color }}
          >
            A
          </span>
          <span className="text-[10px] font-medium text-ink">Comment</span>
          <span className="ml-auto text-[9px] text-graphite">You</span>
        </div>
        <div className="min-h-0 flex-1 overflow-hidden text-[11px] leading-4 whitespace-pre-wrap text-ink">
          {editing ? (
            <InlineEditor annotation={annotation} placeholder="Add a comment" />
          ) : (
            annotation.text || "Add a comment"
          )}
        </div>
      </div>
    )
  }

  if (annotation.kind === "text") {
    return (
      <div
        className="flex h-full w-full items-center whitespace-pre-wrap text-ink"
        style={{
          fontSize: annotation.fontSize ?? 14,
          lineHeight: 1.3,
          fontWeight: 400,
        }}
      >
        {editing ? (
          <InlineEditor annotation={annotation} placeholder="Type something" />
        ) : (
          annotation.text || ""
        )}
      </div>
    )
  }

  if (annotation.kind === "icon") {
    const name =
      annotation.icon && LUCIDE_NAMES.has(annotation.icon) ? annotation.icon : "circle"
    const size = Math.max(14, Math.min(annotation.size.width, annotation.size.height) - 4)
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-0.5 text-center">
        <span style={{ color }}>
          <DynamicIcon
            name={name as IconName}
            size={size}
            strokeWidth={1.25}
            aria-hidden="true"
          />
        </span>
        {editing ? (
          <div className="h-4 w-full px-1">
            <InlineEditor annotation={annotation} placeholder="Caption" />
          </div>
        ) : annotation.text ? (
          <span className="max-w-full truncate text-[10px] leading-3 text-graphite">
            {annotation.text}
          </span>
        ) : null}
      </div>
    )
  }

  if (annotation.kind === "code") {
    return (
      <div className="flex h-full w-full flex-col overflow-hidden rounded-lg border border-rule-strong bg-[#0f1114]">
        <div className="flex h-6 shrink-0 items-center justify-between border-b border-rule px-2.5">
          <span className="text-[9px] font-medium tracking-wide text-graphite uppercase">
            Code
          </span>
          <span className="text-[9px] text-graphite">{annotation.language ?? "text"}</span>
        </div>
        <div
          className="min-h-0 flex-1 overflow-hidden p-2.5 text-[10.5px] leading-4 whitespace-pre-wrap text-ink"
          style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" }}
        >
          {editing ? (
            <InlineEditor annotation={annotation} className="font-mono" placeholder="// code" />
          ) : (
            annotation.text || "// code"
          )}
        </div>
      </div>
    )
  }

  if (annotation.kind === "image") {
    return (
      <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-lg border border-rule-strong bg-elevated">
        {annotation.src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={annotation.src}
            alt={annotation.text || "Inserted image"}
            className="h-full w-full object-cover"
            draggable={false}
          />
        ) : (
          <span className="text-[11px] text-graphite">Image</span>
        )}
      </div>
    )
  }

  if (annotation.kind === "device") {
    return <DeviceFrame annotation={annotation} />
  }

  if (annotation.kind === "table") {
    if (editing) {
      return (
        <div className="h-full w-full rounded-lg border border-rule-strong bg-elevated p-2">
          <InlineEditor annotation={annotation} placeholder="Table name" />
        </div>
      )
    }
    return <TableAnnotation annotation={annotation} />
  }

  if (isShape) {
    return (
      <div className="relative h-full w-full">
        <svg className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
          <ShapeSvg annotation={annotation} />
        </svg>
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-2 text-center text-[11px] leading-4 whitespace-pre-wrap text-ink">
          {editing ? (
            <div className="pointer-events-auto h-full w-full">
              <InlineEditor annotation={annotation} className="text-center" placeholder="Label" />
            </div>
          ) : (
            annotation.text
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="annotation-line h-full w-full">
      <LineSvg annotation={annotation} />
    </div>
  )
}

export function AnnotationNode({ data, selected }: NodeProps<AnnotationFlowNode>) {
  const annotation = data.annotation
  const readOnly = Boolean(data.readOnly)
  const editing = useGraphStore((state) => state.editingAnnotationId === annotation.id)
  const setEditingAnnotation = useGraphStore((state) => state.setEditingAnnotation)
  const beginHistory = useGraphStore((state) => state.beginHistory)
  const canResize = RESIZE_KINDS.includes(annotation.kind)
  const canConnect = CONNECT_KINDS.includes(annotation.kind)
  const canEditText = TEXT_KINDS.includes(annotation.kind)

  return (
    <>
      {!readOnly && canResize ? (
        <NodeResizer
          isVisible={Boolean(selected) && !editing}
          minWidth={24}
          minHeight={16}
          color="#4b8df8"
          onResizeStart={() => beginHistory()}
        />
      ) : null}
      {!readOnly && canConnect ? (
        <>
          <Handle type="source" position={Position.Top} id="top" className="annotation-handle" />
          <Handle type="source" position={Position.Right} id="right" className="annotation-handle" />
          <Handle type="source" position={Position.Bottom} id="bottom" className="annotation-handle" />
          <Handle type="source" position={Position.Left} id="left" className="annotation-handle" />
        </>
      ) : null}
      <div
        className="annotation-content h-full w-full"
        onDoubleClick={(event) => {
          if (readOnly || !canEditText) return
          event.stopPropagation()
          beginHistory()
          setEditingAnnotation(annotation.id)
        }}
      >
        <Content annotation={annotation} />
      </div>
    </>
  )
}
