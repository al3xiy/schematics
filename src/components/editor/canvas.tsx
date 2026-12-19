"use client"

import {
  ConnectionLineType,
  ConnectionMode,
  Panel,
  ReactFlow,
  ReactFlowProvider,
  useNodesInitialized,
  useReactFlow,
  type NodeChangeset,
} from "@xyflow/react"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  ArrowUpRight,
  Boxes,
  Circle,
  Copy,
  Frame,
  LayoutGrid,
  MessageCircle,
  MessageSquare,
  Minus,
  MousePointer2,
  Pencil,
  Plus,
  Redo2,
  Search,
  Smile,
  Square,
  SquareDashed,
  Type,
  Undo2,
} from "lucide-react"
import { toast } from "sonner"

import { Icon } from "@/components/icon"
import { Button } from "@/components/ui/button"
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
} from "@/components/ui/context-menu"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { GROUP_CATALOG, CATALOG, CATEGORY_ORDER } from "@/lib/graph/catalog"
import { ANNOTATION_DEFAULT_SIZE } from "@/lib/graph/factory"
import {
  NODE_HEIGHT,
  NODE_WIDTH,
  snap,
  toFlow,
  type FlowNode,
} from "@/lib/graph/flow-adapter"
import {
  isNodeKind,
  type AnnotationDevice,
  type AnnotationKind,
  type GraphAnnotation,
  type GroupType,
  type NodeKind,
} from "@/lib/graph/schema"
import { useGraphStore } from "@/stores/graph-store"
import { AnnotationNode } from "./annotation-node"
import { ArchNode } from "./arch-node"
import { DiagramEdge } from "./diagram-edge"
import { DiagramNode } from "./diagram-node"
import { GroupNode } from "./group-node"
import { IconPickerDialog } from "./icon-picker-dialog"
import { InsertMenu, type InsertMenuView } from "./insert-menu"
import { Palette } from "./palette"
import { TOOL_SHORTCUTS, type CanvasTool, type ToolOptions } from "./tools"

const nodeTypes = {
  arch: ArchNode,
  diagram: DiagramNode,
  groupNode: GroupNode,
  annotation: AnnotationNode,
}
const edgeTypes = { diagram: DiagramEdge }

const CLICK_TOOLS: CanvasTool[] = ["text", "icon", "comment"]

const TOOL_ICONS: Record<Exclude<CanvasTool, "select">, typeof Square> = {
  rectangle: Square,
  ellipse: Circle,
  arrow: ArrowUpRight,
  line: Minus,
  freehand: Pencil,
  text: Type,
  icon: Smile,
  section: SquareDashed,
  comment: MessageCircle,
  diamond: Square,
  cylinder: Square,
  hexagon: Square,
  document: Square,
  parallelogram: Square,
  device: Frame,
}

const TOOL_LABELS: Record<CanvasTool, string> = {
  select: "Select",
  rectangle: "Rectangle",
  ellipse: "Ellipse",
  diamond: "Diamond",
  cylinder: "Cylinder",
  hexagon: "Hexagon",
  document: "Document",
  parallelogram: "Parallelogram",
  line: "Line",
  arrow: "Arrow",
  freehand: "Free draw",
  text: "Text",
  icon: "Icon",
  section: "Figure / section",
  comment: "Comment",
  device: "Device frame",
}

interface CanvasProps {
  readOnly?: boolean
  compact?: boolean
  onExplainNode?: (nodeId: string) => void
  onRegisterAdd?: (add: (kind: NodeKind) => void) => void
  onOpenChat?: () => void
  onCopyLink?: () => void
}

interface ContextTarget {
  kind: "node" | "edge" | "group" | "annotation" | "pane"
  id?: string
  flowPosition: { x: number; y: number }
}

interface Draft {
  tool: Exclude<CanvasTool, "select">
  start: { x: number; y: number }
  current: { x: number; y: number }
  points: { x: number; y: number }[]
  icon?: string
  device?: AnnotationDevice
}

function CanvasControls() {
  const { zoomIn, zoomOut, fitView } = useReactFlow()

  return (
    <Panel position="bottom-left" className="!m-3">
      <div
        data-editor-ui
        className="flex flex-col overflow-hidden rounded-lg border border-rule-strong bg-panel"
      >
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => void zoomIn()}
              aria-label="Zoom in"
              className="rounded-none"
            >
              <Icon icon={Plus} />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="right">Zoom in</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => void zoomOut()}
              aria-label="Zoom out"
              className="rounded-none border-t border-rule"
            >
              <Icon icon={Minus} />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="right">Zoom out</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => void fitView({ padding: 0.12, maxZoom: 1 })}
              aria-label="Fit view"
              className="rounded-none border-t border-rule"
            >
              <Icon icon={Search} />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="right">Fit view</TooltipContent>
        </Tooltip>
      </div>
    </Panel>
  )
}

function groupAtPosition(
  graph: ReturnType<typeof useGraphStore.getState>["graph"],
  point: { x: number; y: number },
) {
  return graph.groups
    .filter(
      (group) =>
        point.x >= group.position.x &&
        point.x <= group.position.x + group.size.width &&
        point.y >= group.position.y &&
        point.y <= group.position.y + group.size.height,
    )
    .sort((a, b) => a.size.width * a.size.height - b.size.width * b.size.height)[0]
}

function DraftPreview({ draft }: { draft: Draft }) {
  const left = Math.min(draft.start.x, draft.current.x)
  const top = Math.min(draft.start.y, draft.current.y)
  const width = Math.abs(draft.current.x - draft.start.x)
  const height = Math.abs(draft.current.y - draft.start.y)

  if (draft.tool === "freehand" || draft.tool === "line" || draft.tool === "arrow") {
    const points =
      draft.tool === "freehand"
        ? draft.points
        : [draft.start, draft.current]
    const pointString = points.map((point) => `${point.x},${point.y}`).join(" ")
    return (
      <svg className="pointer-events-none absolute inset-0 z-30 h-full w-full">
        <polyline
          points={pointString}
          fill="none"
          stroke="#4b8df8"
          strokeWidth={1.5}
          strokeDasharray={draft.tool === "freehand" ? undefined : "4 4"}
        />
      </svg>
    )
  }

  return (
    <div
      className="pointer-events-none absolute z-30 rounded-lg border border-dashed border-node-blue bg-node-blue/10"
      style={{ left, top, width: Math.max(2, width), height: Math.max(2, height) }}
    />
  )
}

function CanvasInner({
  readOnly = false,
  compact = false,
  onExplainNode,
  onRegisterAdd,
  onOpenChat,
  onCopyLink,
}: CanvasProps) {
  const wrapperRef = useRef<HTMLDivElement>(null)
  const suppressPaneClickRef = useRef(false)
  const suppressPaneClickTimer = useRef<number | null>(null)
  const graph = useGraphStore((state) => state.graph)
  const selection = useGraphStore((state) => state.selection)
  const highlight = useGraphStore((state) => state.highlight)
  const past = useGraphStore((state) => state.past)
  const future = useGraphStore((state) => state.future)
  const { screenToFlowPosition, fitView } = useReactFlow()
  const nodesInitialized = useNodesInitialized()
  const [commandOpen, setCommandOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [initialInsertView] = useState<InsertMenuView | null>(() => {
    if (typeof window === "undefined") return null
    try {
      const intent = window.sessionStorage.getItem("schematics:insert")
      if (intent === "catalog" || intent === "diagram-code") {
        window.sessionStorage.removeItem("schematics:insert")
        return intent
      }
    } catch {
      // ignore storage access failures
    }
    return null
  })
  const [insertOpen, setInsertOpen] = useState(initialInsertView !== null)
  const [insertView, setInsertView] = useState<InsertMenuView>(
    initialInsertView ?? "main",
  )
  const [tool, setTool] = useState<CanvasTool>("select")
  const [pendingIcon, setPendingIcon] = useState("server")
  const [pendingDevice, setPendingDevice] = useState<AnnotationDevice>("browser")
  const [toolbarIconPickerOpen, setToolbarIconPickerOpen] = useState(false)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [contextTarget, setContextTarget] = useState<ContextTarget | null>(null)
  const [layoutAnimating, setLayoutAnimating] = useState(false)

  const { nodes, edges } = useMemo(() => {
    const flow = toFlow(graph, { highlight, readOnly })
    return {
      nodes: flow.nodes.map((node) => {
        const type =
          node.type === "groupNode"
            ? "group"
            : node.type === "annotation"
              ? "annotation"
              : "node"
        const selected =
          (type === "group" && selection?.type === "group") ||
          (type === "annotation" && selection?.type === "annotation") ||
          (type === "node" && selection?.type === "node")
        return {
          ...node,
          selected: selected && selection?.id === node.id,
        }
      }),
      edges: flow.edges.map((edge) => ({
        ...edge,
        selected: selection?.type === "edge" && selection.id === edge.id,
      })),
    }
  }, [graph, highlight, selection, readOnly])

  const addAtCenter = useCallback(
    (kind: NodeKind) => {
      const rect = wrapperRef.current?.getBoundingClientRect()
      if (!rect) return
      const point = screenToFlowPosition({
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      })
      const state = useGraphStore.getState()
      const base = { x: point.x - NODE_WIDTH / 2, y: point.y - NODE_HEIGHT / 2 }
      const stepX = NODE_WIDTH + 32
      const stepY = NODE_HEIGHT + 32
      const occupied = (candidate: { x: number; y: number }) =>
        state.graph.nodes.some(
          (node) =>
            Math.abs(node.position.x - candidate.x) < NODE_WIDTH + 8 &&
            Math.abs(node.position.y - candidate.y) < NODE_HEIGHT + 8,
        )
      let position = base
      if (occupied(base)) {
        let found = false
        for (let ring = 1; ring <= 5 && !found; ring += 1) {
          for (let row = -ring; row <= ring && !found; row += 1) {
            for (let col = -ring; col <= ring && !found; col += 1) {
              if (Math.max(Math.abs(row), Math.abs(col)) !== ring) continue
              const candidate = {
                x: base.x + col * stepX,
                y: base.y + row * stepY,
              }
              if (!occupied(candidate)) {
                position = candidate
                found = true
              }
            }
          }
        }
      }
      const parent = groupAtPosition(state.graph, point)
      const id = state.addNode(kind, position)
      if (parent) state.setParent(id, parent.id)
      setCommandOpen(false)
    },
    [screenToFlowPosition],
  )

  const addAnnotationAtCenter = useCallback(
    (
      kind: AnnotationKind,
      overrides: Partial<Omit<GraphAnnotation, "id" | "kind" | "position">> = {},
    ) => {
      const rect = wrapperRef.current?.getBoundingClientRect()
      if (!rect) return
      const point = screenToFlowPosition({
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      })
      const size = overrides.size ?? ANNOTATION_DEFAULT_SIZE[kind]
      useGraphStore.getState().addAnnotation(kind, {
        x: point.x - size.width / 2,
        y: point.y - size.height / 2,
      }, overrides)
    },
    [screenToFlowPosition],
  )

  const addGroupAtCenter = useCallback(() => {
    const rect = wrapperRef.current?.getBoundingClientRect()
    if (!rect) return
    const point = screenToFlowPosition({
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    })
    useGraphStore
      .getState()
      .addGroup("container", { x: point.x - 240, y: point.y - 160 })
  }, [screenToFlowPosition])

  useEffect(() => {
    onRegisterAdd?.(addAtCenter)
  }, [addAtCenter, onRegisterAdd])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault()
        setCommandOpen((open) => !open)
      }
    }
    const openInsert = (event: Event) => {
      const detail = (event as CustomEvent<{ view?: InsertMenuView }>).detail
      setInsertView(detail?.view ?? "main")
      setInsertOpen(true)
      setPaletteOpen(false)
    }
    window.addEventListener("keydown", handleKeyDown)
    window.addEventListener("schematics:open-insert", openInsert)
    return () => {
      window.removeEventListener("keydown", handleKeyDown)
      window.removeEventListener("schematics:open-insert", openInsert)
    }
  }, [])

  useEffect(() => {
    if (readOnly) return
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target
      const typing =
        target instanceof HTMLElement &&
        target.closest("input, textarea, select, [contenteditable=true]") !== null
      const meta = event.metaKey || event.ctrlKey
      if (typing) return

      if (meta && event.key.toLowerCase() === "j") {
        event.preventDefault()
        onOpenChat?.()
        setTimeout(
          () => window.dispatchEvent(new CustomEvent("schematics:focus-chat")),
          60,
        )
        return
      }
      if (meta || event.altKey) return

      if (event.key === "Escape") {
        setTool("select")
        setDraft(null)
        setInsertOpen(false)
        return
      }
      if (event.key === "/") {
        event.preventDefault()
        setInsertOpen(true)
        setPaletteOpen(false)
        return
      }
      const key = event.key.toLowerCase()
      const shortcuts: Record<string, CanvasTool> = {
        v: "select",
        r: "rectangle",
        o: "ellipse",
        a: "arrow",
        l: "line",
        d: "freehand",
        t: "text",
        i: "icon",
        f: "section",
        c: "comment",
      }
      const next = shortcuts[key]
      if (!next) return
      event.preventDefault()
      if (next === "icon") {
        setToolbarIconPickerOpen(true)
      } else {
        setTool(next)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [readOnly, onOpenChat])

  // Wait until React Flow has measured the nodes before the first fit.
  useEffect(() => {
    if (!nodesInitialized) return
    const timer = setTimeout(() => {
      void fitView({ padding: 0.12, maxZoom: 1 })
    }, 40)
    return () => clearTimeout(timer)
  }, [fitView, nodesInitialized])

  // Re-fit whenever the canvas container resizes (panel open/close or divider drag).
  useEffect(() => {
    const element = wrapperRef.current
    if (!element || typeof ResizeObserver === "undefined") return
    let timer: number | null = null
    const observer = new ResizeObserver(() => {
      if (timer) window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        void fitView({ padding: 0.12, maxZoom: 1, duration: 200 })
      }, 120)
    })
    observer.observe(element)
    return () => {
      observer.disconnect()
      if (timer) window.clearTimeout(timer)
    }
  }, [fitView])

  useEffect(() => {
    const handler = () => {
      setLayoutAnimating(true)
      useGraphStore.getState().applyLayout()
      setTimeout(() => setLayoutAnimating(false), 380)
      setTimeout(() => void fitView({ padding: 0.12, maxZoom: 1, duration: 300 }), 60)
    }
    const fit = () => {
      setTimeout(() => void fitView({ padding: 0.12, maxZoom: 1, duration: 300 }), 120)
    }
    window.addEventListener("schematics:auto-layout", handler)
    window.addEventListener("schematics:fit-view", fit)
    return () => {
      window.removeEventListener("schematics:auto-layout", handler)
      window.removeEventListener("schematics:fit-view", fit)
    }
  }, [fitView])

  const handleNodesChange = useCallback((changes: NodeChangeset<FlowNode>) => {
    for (const change of changes.getByType("dimensions")) {
      if (change.resizing === undefined || !change.dimensions) continue
      const state = useGraphStore.getState()
      const annotation = (state.graph.annotations ?? []).find(
        (candidate) => candidate.id === change.id,
      )
      if (annotation) {
        state.setAnnotationSize(annotation.id, change.dimensions)
      }
    }
    for (const change of changes.getByType("position")) {
      if (!change.position) continue
      const state = useGraphStore.getState()
      const group = state.graph.groups.find((candidate) => candidate.id === change.id)
      if (group) {
        const parent = group.parentId
          ? state.graph.groups.find((candidate) => candidate.id === group.parentId)
          : undefined
        const nextAbsolute = {
          x: change.position.x + (parent?.position.x ?? 0),
          y: change.position.y + (parent?.position.y ?? 0),
        }
        const delta = {
          x: nextAbsolute.x - group.position.x,
          y: nextAbsolute.y - group.position.y,
        }
        if (delta.x !== 0 || delta.y !== 0) {
          state.moveGroupBy(group.id, delta)
        }
        continue
      }

      const annotation = (state.graph.annotations ?? []).find(
        (candidate) => candidate.id === change.id,
      )
      if (annotation) {
        state.setAnnotationPosition(annotation.id, change.position)
        continue
      }

      const node = state.graph.nodes.find((candidate) => candidate.id === change.id)
      if (!node) continue
      const parent = node.parentId
        ? state.graph.groups.find((candidate) => candidate.id === node.parentId)
        : undefined
      state.setNodePosition(node.id, {
        x: change.position.x + (parent?.position.x ?? 0),
        y: change.position.y + (parent?.position.y ?? 0),
      })
    }
  }, [])

  const handleNodeDragStart = useCallback(() => {
    useGraphStore.getState().beginHistory()
  }, [])

  const handleNodeDragStop = useCallback((node: FlowNode) => {
    if (node.type === "groupNode" || node.type === "annotation") return
    const state = useGraphStore.getState()
    const stored = state.graph.nodes.find((candidate) => candidate.id === node.id)
    if (!stored) return
    const center = {
      x: stored.position.x + NODE_WIDTH / 2,
      y: stored.position.y + NODE_HEIGHT / 2,
    }
    const target = groupAtPosition(state.graph, center)
    if ((target?.id ?? null) !== (stored.parentId ?? null)) {
      state.setParent(stored.id, target?.id ?? null)
    }
  }, [])

  const handleDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault()
      if (readOnly) return
      const kind = event.dataTransfer.getData("application/schematics-kind")
      if (!isNodeKind(kind)) return
      const point = screenToFlowPosition({ x: event.clientX, y: event.clientY })
      const position = { x: point.x - NODE_WIDTH / 2, y: point.y - NODE_HEIGHT / 2 }
      const state = useGraphStore.getState()
      const parent = groupAtPosition(state.graph, point)
      const id = state.addNode(kind, position)
      if (parent) state.setParent(id, parent.id)
    },
    [readOnly, screenToFlowPosition],
  )

  const handleContextMenu = useCallback(
    (event: React.MouseEvent) => {
      const target = event.target as HTMLElement
      const nodeElement = target.closest(".react-flow__node") as HTMLElement | null
      const edgeElement = target.closest(".react-flow__edge") as HTMLElement | null
      const flowPosition = screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      })

      if (nodeElement) {
        const id = nodeElement.getAttribute("data-id")
        if (id) {
          const isGroup = graph.groups.some((group) => group.id === id)
          const isAnnotation = (graph.annotations ?? []).some(
            (annotation) => annotation.id === id,
          )
          setContextTarget({
            kind: isGroup ? "group" : isAnnotation ? "annotation" : "node",
            id,
            flowPosition,
          })
          return
        }
      }

      if (edgeElement) {
        const id =
          edgeElement.getAttribute("data-id") ??
          edgeElement.getAttribute("data-testid")?.replace("rf__edge-", "")
        if (id) {
          setContextTarget({ kind: "edge", id, flowPosition })
          return
        }
      }

      setContextTarget({ kind: "pane", flowPosition })
    },
    [graph.annotations, graph.groups, screenToFlowPosition],
  )

  const applyLayout = () => {
    setLayoutAnimating(true)
    useGraphStore.getState().applyLayout()
    setTimeout(() => setLayoutAnimating(false), 380)
    setTimeout(() => void fitView({ padding: 0.12, maxZoom: 1, duration: 300 }), 60)
  }

  const localPoint = (clientX: number, clientY: number) => {
    const rect = wrapperRef.current!.getBoundingClientRect()
    return { x: clientX - rect.left, y: clientY - rect.top }
  }

  const createClickAnnotation = (
    toolKind: Exclude<CanvasTool, "select">,
    clientX: number,
    clientY: number,
  ) => {
    const point = screenToFlowPosition({ x: clientX, y: clientY })
    const overrides: {
      icon?: string
      device?: AnnotationDevice
      text?: string
    } = {}
    if (toolKind === "icon") overrides.icon = pendingIcon
    if (toolKind === "device") overrides.device = pendingDevice
    if (toolKind === "text") overrides.text = ""
    const size = ANNOTATION_DEFAULT_SIZE[toolKind as AnnotationKind]
    const state = useGraphStore.getState()
    const id = state.addAnnotation(
      toolKind as AnnotationKind,
      {
        x: point.x - size.width / 2,
        y: point.y - size.height / 2,
      },
      overrides,
    )
    if (toolKind === "text") {
      state.setEditingAnnotation(id)
      suppressPaneClickRef.current = true
      if (suppressPaneClickTimer.current) {
        window.clearTimeout(suppressPaneClickTimer.current)
      }
      suppressPaneClickTimer.current = window.setTimeout(() => {
        suppressPaneClickRef.current = false
      }, 350)
    }
  }

  const handlePointerDownCapture = (event: React.PointerEvent<HTMLDivElement>) => {
    if (readOnly || tool === "select") return
    const target = event.target as HTMLElement
    if (target.closest("[data-editor-ui]")) return
    if (target.closest(".react-flow__handle")) return
    if (event.button !== 0) return
    event.stopPropagation()
    event.preventDefault()

    if (CLICK_TOOLS.includes(tool)) {
      createClickAnnotation(tool, event.clientX, event.clientY)
      setTool("select")
      return
    }

    const point = localPoint(event.clientX, event.clientY)
    setDraft({
      tool,
      start: point,
      current: point,
      points: [point],
      icon: pendingIcon,
      device: pendingDevice,
    })
    wrapperRef.current?.setPointerCapture(event.pointerId)
  }

  useEffect(() => {
    return () => {
      if (suppressPaneClickTimer.current) {
        window.clearTimeout(suppressPaneClickTimer.current)
      }
    }
  }, [])

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!draft) return
    const point = localPoint(event.clientX, event.clientY)
    setDraft((current) => {
      if (!current) return current
      if (current.tool === "freehand") {
        const last = current.points[current.points.length - 1]
        if (last && Math.abs(last.x - point.x) + Math.abs(last.y - point.y) < 2) {
          return { ...current, current: point }
        }
        return { ...current, current: point, points: [...current.points, point] }
      }
      return { ...current, current: point }
    })
  }

  const finishDraft = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!draft) return
    const rect = wrapperRef.current?.getBoundingClientRect()
    if (!rect) return
    if (wrapperRef.current?.hasPointerCapture(event.pointerId)) {
      wrapperRef.current.releasePointerCapture(event.pointerId)
    }
    const state = useGraphStore.getState()
    const toFlowPoint = (point: { x: number; y: number }) =>
      screenToFlowPosition({ x: rect.left + point.x, y: rect.top + point.y })
    const endPoint = localPoint(event.clientX, event.clientY)
    const distance =
      Math.abs(endPoint.x - draft.start.x) + Math.abs(endPoint.y - draft.start.y)

    const toolKind = draft.tool

    if (toolKind === "freehand") {
      if (draft.points.length < 2) {
        setDraft(null)
        setTool("select")
        return
      }
      const flowPoints = draft.points.map(toFlowPoint)
      const xs = flowPoints.map((point) => point.x)
      const ys = flowPoints.map((point) => point.y)
      const minX = Math.min(...xs)
      const minY = Math.min(...ys)
      const rawWidth = Math.max(...xs) - minX
      const rawHeight = Math.max(...ys) - minY
      const width = Math.max(16, snap(rawWidth))
      const height = Math.max(16, snap(rawHeight))
      const offsetX = (width - rawWidth) / 2
      const offsetY = (height - rawHeight) / 2
      state.addAnnotation(
        "freehand",
        { x: minX - offsetX, y: minY - offsetY },
        {
          size: { width, height },
          points: flowPoints.map((point) => ({
            x: point.x - minX + offsetX,
            y: point.y - minY + offsetY,
          })),
        },
      )
    } else if (toolKind === "line" || toolKind === "arrow") {
      if (distance < 6) {
        setDraft(null)
        setTool("select")
        return
      }
      const start = toFlowPoint(draft.start)
      const end = toFlowPoint(endPoint)
      const minX = Math.min(start.x, end.x)
      const minY = Math.min(start.y, end.y)
      const rawWidth = Math.abs(end.x - start.x)
      const rawHeight = Math.abs(end.y - start.y)
      const width = Math.max(16, snap(rawWidth))
      const height = Math.max(16, snap(rawHeight))
      const offsetX = (width - rawWidth) / 2
      const offsetY = (height - rawHeight) / 2
      state.addAnnotation(
        toolKind,
        { x: minX - offsetX, y: minY - offsetY },
        {
          size: { width, height },
          points: [
            { x: start.x - minX + offsetX, y: start.y - minY + offsetY },
            { x: end.x - minX + offsetX, y: end.y - minY + offsetY },
          ],
        },
      )
    } else {
      const start = toFlowPoint(draft.start)
      const end = toFlowPoint(endPoint)
      const defaultSize = ANNOTATION_DEFAULT_SIZE[toolKind as AnnotationKind]
      const useDefault = distance < 12
      const minX = Math.min(start.x, end.x)
      const minY = Math.min(start.y, end.y)
      const rawWidth = Math.abs(end.x - start.x)
      const rawHeight = Math.abs(end.y - start.y)
      const width = useDefault ? defaultSize.width : Math.max(32, snap(rawWidth))
      const height = useDefault ? defaultSize.height : Math.max(32, snap(rawHeight))
      state.addAnnotation(
        toolKind as AnnotationKind,
        useDefault ? { x: start.x - width / 2, y: start.y - height / 2 } : { x: minX, y: minY },
        {
          size: { width, height },
          ...(toolKind === "icon" ? { icon: draft.icon ?? pendingIcon } : {}),
          ...(toolKind === "device" ? { device: draft.device ?? pendingDevice } : {}),
        },
      )
    }

    setDraft(null)
    setTool("select")
  }

  const handleCopy = () => {
    onCopyLink?.()
  }

  const overflowMark = graph.nodes.length + graph.groups.length + (graph.annotations?.length ?? 0)

  const flow = (
    <div
      ref={wrapperRef}
      className={`relative h-full w-full ${layoutAnimating ? "layout-animating" : ""} ${
        tool !== "select" && !readOnly ? "cursor-crosshair" : ""
      } ${tool === "line" || tool === "arrow" ? "tool-connector" : ""}`}
      onDrop={handleDrop}
      onDragOver={(event) => {
        event.preventDefault()
        event.dataTransfer.dropEffect = "copy"
      }}
      onContextMenu={readOnly ? undefined : handleContextMenu}
      onPointerDownCapture={handlePointerDownCapture}
      onPointerMove={handlePointerMove}
      onPointerUp={finishDraft}
      onPointerCancel={() => {
        setDraft(null)
        setTool("select")
      }}
    >
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={handleNodesChange}
        onNodeDragStart={handleNodeDragStart}
        onNodeDragStop={(_event, node) => handleNodeDragStop(node)}
        onNodeClick={(_event, node) => {
          const isGroup = graph.groups.some((group) => group.id === node.id)
          const annotation = (graph.annotations ?? []).find(
            (candidate) => candidate.id === node.id,
          )
          useGraphStore.getState().setSelection({
            type: isGroup ? "group" : annotation ? "annotation" : "node",
            id: node.id,
          })
          if (annotation?.kind === "text") {
            useGraphStore.getState().beginHistory()
            useGraphStore.getState().setEditingAnnotation(annotation.id)
          }
        }}
        onEdgeClick={(_event, edge) => {
          useGraphStore.getState().setSelection({ type: "edge", id: edge.id })
        }}
        onPaneClick={() => {
          if (suppressPaneClickRef.current) {
            suppressPaneClickRef.current = false
            return
          }
          if (tool !== "select") return
          useGraphStore.getState().setSelection(null)
          useGraphStore.getState().clearHighlight()
          useGraphStore.getState().setEditingAnnotation(null)
        }}
        onConnect={(connection) => {
          if (!connection.source || !connection.target) return
          if (tool !== "select" && tool !== "line" && tool !== "arrow") return
          const result = useGraphStore.getState().connect(connection.source, connection.target, {
            sourceHandle: connection.sourceHandle ?? undefined,
            targetHandle: connection.targetHandle ?? undefined,
            arrowEnd: tool !== "line",
          })
          if (!result.ok && result.message) {
            toast.error(result.message)
          }
          if (tool === "line" || tool === "arrow") {
            setTool("select")
          }
        }}
        onReconnect={(oldEdge, connection) => {
          if (!connection.source || !connection.target) return
          useGraphStore.getState().reconnectEdge(oldEdge.id, {
            source: connection.source,
            target: connection.target,
            sourceHandle: connection.sourceHandle ?? undefined,
            targetHandle: connection.targetHandle ?? undefined,
          })
        }}
        connectionMode={ConnectionMode.Loose}
        edgesReconnectable
        connectionLineType={ConnectionLineType.Straight}
        connectionLineStyle={{ stroke: "#4b8df8", strokeWidth: 1.5 }}
        snapToGrid
        snapGrid={[16, 16]}
        fitView
        fitViewOptions={{ padding: 0.12, maxZoom: 1 }}
        minZoom={0.2}
        maxZoom={2}
        nodesDraggable={!readOnly && tool === "select"}
        nodesConnectable={
          !readOnly && (tool === "select" || tool === "line" || tool === "arrow")
        }
        elementsSelectable={tool === "select" || tool === "line" || tool === "arrow"}
        deleteKeyCode={null}
        panOnDrag={tool === "select"}
        zoomOnScroll={tool === "select"}
        zoomOnDoubleClick={false}
        proOptions={{ hideAttribution: true }}
        defaultEdgeOptions={{ type: "smoothstep" }}
        className="eraser-canvas"
      >
        <CanvasControls />
        {!compact && !readOnly ? (
          <Panel position="top-left" className="!m-0">
            <div data-editor-ui className="flex items-start gap-2">
              <div className="mt-4 ml-4 flex w-12 flex-col items-center gap-1 rounded-2xl border border-rule-strong bg-panel/95 p-1.5 shadow-xl backdrop-blur">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant={insertOpen ? "secondary" : "ghost"}
                      size="icon-sm"
                      aria-label="Insert menu"
                      onClick={() => {
                        setInsertOpen((open) => {
                          const next = !open
                          if (next) setInsertView("main")
                          return next
                        })
                        setPaletteOpen(false)
                      }}
                      className="h-9 w-9 rounded-xl"
                    >
                      <Icon icon={Plus} size={18} />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="right">Insert menu (/)</TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="AI chat"
                      onClick={() => {
                        onOpenChat?.()
                        setTimeout(
                          () => window.dispatchEvent(new CustomEvent("schematics:focus-chat")),
                          60,
                        )
                      }}
                      className="h-9 w-9 rounded-xl"
                    >
                      <Icon icon={MessageSquare} size={17} />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="right">AI chat (⌘J)</TooltipContent>
                </Tooltip>
                <span className="my-0.5 h-px w-7 bg-rule" aria-hidden="true" />

                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant={tool === "select" ? "secondary" : "ghost"}
                      size="icon-sm"
                      aria-label="Select tool"
                      onClick={() => setTool("select")}
                      className="h-9 w-9 rounded-xl"
                    >
                      <Icon icon={MousePointer2} size={16} />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="right">Select (V)</TooltipContent>
                </Tooltip>

                {(
                  [
                    "rectangle",
                    "ellipse",
                    "arrow",
                    "line",
                    "freehand",
                    "text",
                    "icon",
                  ] as CanvasTool[]
                ).map((toolKind) => {
                  const ToolIcon = TOOL_ICONS[toolKind as Exclude<CanvasTool, "select">]
                  return (
                    <Tooltip key={toolKind}>
                      <TooltipTrigger asChild>
                        <Button
                          variant={tool === toolKind ? "secondary" : "ghost"}
                          size="icon-sm"
                          aria-label={`${TOOL_LABELS[toolKind]} tool`}
                          onClick={() => {
                            if (toolKind === "icon") {
                              setToolbarIconPickerOpen(true)
                              return
                            }
                            setTool(toolKind)
                            setInsertOpen(false)
                            setPaletteOpen(false)
                          }}
                          className="h-9 w-9 rounded-xl"
                        >
                          <Icon icon={ToolIcon} size={16} />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent side="right">
                        {TOOL_LABELS[toolKind]}
                        {TOOL_SHORTCUTS[toolKind] ? ` (${TOOL_SHORTCUTS[toolKind]})` : ""}
                      </TooltipContent>
                    </Tooltip>
                  )
                })}

                <span className="my-0.5 h-px w-7 bg-rule" aria-hidden="true" />

                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant={tool === "section" ? "secondary" : "ghost"}
                      size="icon-sm"
                      aria-label="Figure or section tool"
                      onClick={() => setTool("section")}
                      className="h-9 w-9 rounded-xl"
                    >
                      <Icon icon={SquareDashed} size={16} />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="right">Figure / section (F)</TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant={tool === "comment" ? "secondary" : "ghost"}
                      size="icon-sm"
                      aria-label="Comment tool"
                      onClick={() => setTool("comment")}
                      className="h-9 w-9 rounded-xl"
                    >
                      <Icon icon={MessageCircle} size={16} />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="right">Comment (C)</TooltipContent>
                </Tooltip>

                <span className="my-0.5 h-px w-7 bg-rule" aria-hidden="true" />

                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant={paletteOpen ? "secondary" : "ghost"}
                      size="icon-sm"
                      aria-label="Architecture components"
                      onClick={() => {
                        setPaletteOpen((open) => !open)
                        setInsertOpen(false)
                      }}
                      className="h-9 w-9 rounded-xl"
                    >
                      <Icon icon={Boxes} size={16} />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="right">Architecture components</TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Add container"
                      onClick={addGroupAtCenter}
                      className="h-9 w-9 rounded-xl"
                    >
                      <Icon icon={Frame} size={16} />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="right">Add container</TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Auto-layout"
                      onClick={applyLayout}
                      className="h-9 w-9 rounded-xl"
                    >
                      <Icon icon={LayoutGrid} size={16} />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="right">Auto-layout</TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Undo"
                      disabled={past.length === 0}
                      onClick={() => useGraphStore.getState().undo()}
                      className="h-9 w-9 rounded-xl"
                    >
                      <Icon icon={Undo2} size={16} />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="right">Undo</TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Redo"
                      disabled={future.length === 0}
                      onClick={() => useGraphStore.getState().redo()}
                      className="h-9 w-9 rounded-xl"
                    >
                      <Icon icon={Redo2} size={16} />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="right">Redo</TooltipContent>
                </Tooltip>
              </div>

              {tool !== "select" ? (
                <div className="mt-4 rounded-lg border border-rule-strong bg-panel/95 px-3 py-2 text-[11px] text-graphite shadow-xl backdrop-blur">
                  <span className="font-medium text-ink">{TOOL_LABELS[tool]}</span> —{" "}
                  {CLICK_TOOLS.includes(tool)
                    ? "click the canvas to place"
                    : "drag on the canvas to draw"}{" "}
                  · Esc to cancel
                </div>
              ) : null}
            </div>
          </Panel>
        ) : null}

        {!compact && !readOnly && paletteOpen ? (
          <Panel position="top-left" className="!m-0">
            <div
              data-editor-ui
              className="mt-4 ml-[72px] h-[min(520px,calc(100vh-120px))] w-64 overflow-hidden rounded-xl border border-rule-strong bg-panel shadow-2xl"
            >
              <Palette
                onAdd={(kind) => {
                  addAtCenter(kind)
                  setPaletteOpen(false)
                }}
              />
            </div>
          </Panel>
        ) : null}

        {overflowMark === 0 ? (
          <Panel position="top-center" className="!mt-28">
            <div className="flex max-w-sm flex-col items-center gap-1.5 rounded-xl border border-rule-strong bg-panel/90 px-5 py-4 text-center">
              <p className="text-[13px] leading-5 font-medium text-ink">
                {readOnly ? "This diagram is empty." : "Start from a sentence."}
              </p>
              <p className="text-[12px] leading-5 text-graphite">
                {readOnly
                  ? "Nothing has been drawn on this diagram yet."
                  : "Describe the product in AI chat on the right, or press + to insert shapes, icons, figures and more."}
              </p>
            </div>
          </Panel>
        ) : null}

        {!compact ? (
          <Panel position="bottom-center" className="!mb-3">
            <div
              data-editor-ui
              className="flex items-center gap-1 rounded-xl border border-rule-strong bg-panel/95 p-1 shadow-xl backdrop-blur"
            >
              <Button
                variant="ghost"
                size="sm"
                onClick={handleCopy}
                className="h-8 gap-2 rounded-lg px-3 text-[12px]"
              >
                <Icon icon={Copy} size={14} />
                Copy link
              </Button>
            </div>
          </Panel>
        ) : null}
      </ReactFlow>

      {!compact && !readOnly ? (
        <>
          <InsertMenu
            key={insertView}
            open={insertOpen}
            initialView={insertView}
            onClose={() => {
              setInsertOpen(false)
              setInsertView("main")
            }}
            onOpenChat={() => onOpenChat?.()}
            onPickTool={(nextTool: CanvasTool, options?: ToolOptions) => {
              if (nextTool === "icon" && options?.icon) setPendingIcon(options.icon)
              if (nextTool === "device" && options?.device) setPendingDevice(options.device)
              setTool(nextTool)
              setInsertOpen(false)
            }}
            onInsertCode={() =>
              addAnnotationAtCenter("code", { text: "// code", language: "text" })
            }
            onInsertImage={(dataUrl, name) =>
              addAnnotationAtCenter("image", {
                src: dataUrl,
                text: name,
                size: { width: 320, height: 200 },
              })
            }
          />
          <IconPickerDialog
            open={toolbarIconPickerOpen}
            onOpenChange={setToolbarIconPickerOpen}
            onSelect={(icon) => {
              setPendingIcon(icon)
              setTool("icon")
            }}
          />
        </>
      ) : null}

      {draft ? <DraftPreview draft={draft} /> : null}
    </div>
  )

  return (
    <>
      {readOnly ? (
        flow
      ) : (
        <ContextMenu>
          <ContextMenuTrigger asChild>{flow}</ContextMenuTrigger>
          <ContextMenuContent className="w-52">
            {contextTarget?.kind === "node" && contextTarget.id ? (
              <>
                <ContextMenuItem
                  onSelect={() => useGraphStore.getState().duplicateNode(contextTarget.id!)}
                >
                  Duplicate
                </ContextMenuItem>
                <ContextMenuItem
                  onSelect={() => {
                    useGraphStore
                      .getState()
                      .setSelection({ type: "node", id: contextTarget.id! })
                    onExplainNode?.(contextTarget.id!)
                  }}
                >
                  Explain trade-offs
                </ContextMenuItem>
                <ContextMenuSeparator />
                <ContextMenuItem
                  variant="destructive"
                  onSelect={() => useGraphStore.getState().removeNode(contextTarget.id!)}
                >
                  Delete
                </ContextMenuItem>
              </>
            ) : null}

            {contextTarget?.kind === "annotation" && contextTarget.id ? (
              <>
                <ContextMenuItem
                  onSelect={() =>
                    useGraphStore.getState().duplicateAnnotation(contextTarget.id!)
                  }
                >
                  Duplicate
                </ContextMenuItem>
                <ContextMenuSeparator />
                <ContextMenuItem
                  variant="destructive"
                  onSelect={() =>
                    useGraphStore.getState().removeAnnotation(contextTarget.id!)
                  }
                >
                  Delete
                </ContextMenuItem>
              </>
            ) : null}

            {contextTarget?.kind === "group" && contextTarget.id ? (
              <ContextMenuItem
                variant="destructive"
                onSelect={() => useGraphStore.getState().removeNode(contextTarget.id!)}
              >
                Delete container
              </ContextMenuItem>
            ) : null}

            {contextTarget?.kind === "edge" && contextTarget.id ? (
              <ContextMenuItem
                variant="destructive"
                onSelect={() => useGraphStore.getState().removeEdge(contextTarget.id!)}
              >
                Delete connection
              </ContextMenuItem>
            ) : null}

            {contextTarget?.kind === "pane" ? (
              <>
                <ContextMenuItem
                  onSelect={() => {
                    setInsertOpen(true)
                    setPaletteOpen(false)
                  }}
                >
                  Insert item
                </ContextMenuItem>
                <ContextMenuItem onSelect={() => setCommandOpen(true)}>
                  Add architecture component
                </ContextMenuItem>
                <ContextMenuItem onSelect={applyLayout}>Auto-layout</ContextMenuItem>
                <ContextMenuSeparator />
                <ContextMenuSub>
                  <ContextMenuSubTrigger>Add container</ContextMenuSubTrigger>
                  <ContextMenuSubContent>
                    {Object.values(GROUP_CATALOG).map((group) => (
                      <ContextMenuItem
                        key={group.type}
                        onSelect={() =>
                          useGraphStore
                            .getState()
                            .addGroup(group.type as GroupType, {
                              x: contextTarget.flowPosition.x,
                              y: contextTarget.flowPosition.y,
                            })
                        }
                      >
                        {group.label}
                      </ContextMenuItem>
                    ))}
                  </ContextMenuSubContent>
                </ContextMenuSub>
              </>
            ) : null}
          </ContextMenuContent>
        </ContextMenu>
      )}

      <CommandDialog
        open={commandOpen}
        onOpenChange={setCommandOpen}
        title="Add component"
        description="Search the component catalog."
        className="max-w-lg"
      >
        <Command>
          <CommandInput placeholder="Search components" />
          <CommandList>
            <CommandEmpty>No components found.</CommandEmpty>
            {CATEGORY_ORDER.map((category) => {
              const entries = Object.values(CATALOG).filter(
                (entry) => entry.category === category,
              )
              if (entries.length === 0) return null
              return (
                <CommandGroup key={category} heading={category}>
                  {entries.map((entry) => (
                    <CommandItem
                      key={entry.kind}
                      value={`${entry.label} ${entry.kind} ${entry.description}`}
                      onSelect={() => addAtCenter(entry.kind)}
                    >
                      <Icon icon={entry.icon} />
                      <span>{entry.label}</span>
                      <span className="ml-auto text-[11px] text-graphite">
                        {entry.kind}
                      </span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              )
            })}
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  )
}

export function EditorCanvas(props: CanvasProps) {
  return (
    <ReactFlowProvider>
      <CanvasInner {...props} />
    </ReactFlowProvider>
  )
}
