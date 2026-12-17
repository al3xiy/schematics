"use client"

import {
  Background,
  BackgroundVariant,
  ConnectionLineType,
  Panel,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type NodeChangeset,
} from "@xyflow/react"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  Boxes,
  Copy,
  Frame,
  LayoutGrid,
  MessageSquare,
  Minus,
  Plus,
  Redo2,
  Search,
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
import {
  NODE_HEIGHT,
  NODE_WIDTH,
  toFlow,
  type FlowNode,
} from "@/lib/graph/flow-adapter"
import { isNodeKind, type GroupType, type NodeKind } from "@/lib/graph/schema"
import { useGraphStore } from "@/stores/graph-store"
import { ArchNode } from "./arch-node"
import { GroupNode } from "./group-node"
import { Palette } from "./palette"

const nodeTypes = { arch: ArchNode, groupNode: GroupNode }

interface CanvasProps {
  readOnly?: boolean
  compact?: boolean
  onExplainNode?: (nodeId: string) => void
  onRegisterAdd?: (add: (kind: NodeKind) => void) => void
  onOpenChat?: () => void
  onCopyLink?: () => void
}

interface ContextTarget {
  kind: "node" | "edge" | "group" | "pane"
  id?: string
  flowPosition: { x: number; y: number }
}

function CanvasControls() {
  const { zoomIn, zoomOut, fitView } = useReactFlow()

  return (
    <Panel position="bottom-left" className="!m-3">
      <div className="flex flex-col overflow-hidden rounded-lg border border-rule-strong bg-panel">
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
              onClick={() => void fitView({ padding: 40, maxZoom: 1 })}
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

function CanvasInner({
  readOnly = false,
  compact = false,
  onExplainNode,
  onRegisterAdd,
  onOpenChat,
  onCopyLink,
}: CanvasProps) {
  const wrapperRef = useRef<HTMLDivElement>(null)
  const graph = useGraphStore((state) => state.graph)
  const selection = useGraphStore((state) => state.selection)
  const highlight = useGraphStore((state) => state.highlight)
  const past = useGraphStore((state) => state.past)
  const future = useGraphStore((state) => state.future)
  const { screenToFlowPosition, fitView } = useReactFlow()
  const [commandOpen, setCommandOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [contextTarget, setContextTarget] = useState<ContextTarget | null>(null)
  const [layoutAnimating, setLayoutAnimating] = useState(false)

  const { nodes, edges } = useMemo(() => {
    const flow = toFlow(graph, { highlight, readOnly })
    return {
      nodes: flow.nodes.map((node) => {
        const type = node.type === "groupNode" ? "group" : "node"
        const selected =
          (type === "group" && selection?.type === "group") ||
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
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => {
      void fitView({ padding: 40, maxZoom: 1 })
    }, 60)
    return () => clearTimeout(timer)
  }, [fitView])

  useEffect(() => {
    const handler = () => {
      setLayoutAnimating(true)
      useGraphStore.getState().applyLayout()
      setTimeout(() => setLayoutAnimating(false), 380)
      setTimeout(() => void fitView({ padding: 40, maxZoom: 1, duration: 300 }), 60)
    }
    const fit = () => {
      setTimeout(() => void fitView({ padding: 40, maxZoom: 1, duration: 300 }), 120)
    }
    window.addEventListener("schematics:auto-layout", handler)
    window.addEventListener("schematics:fit-view", fit)
    return () => {
      window.removeEventListener("schematics:auto-layout", handler)
      window.removeEventListener("schematics:fit-view", fit)
    }
  }, [fitView])

  const handleNodesChange = useCallback((changes: NodeChangeset<FlowNode>) => {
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
    if (node.type === "groupNode") return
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
          setContextTarget({
            kind: isGroup ? "group" : "node",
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
    [graph.groups, screenToFlowPosition],
  )

  const applyLayout = () => {
    setLayoutAnimating(true)
    useGraphStore.getState().applyLayout()
    setTimeout(() => setLayoutAnimating(false), 380)
    setTimeout(() => void fitView({ padding: 40, maxZoom: 1, duration: 300 }), 60)
  }

  const flow = (
    <div
      ref={wrapperRef}
      className={`relative h-full w-full ${layoutAnimating ? "layout-animating" : ""}`}
      onDrop={handleDrop}
      onDragOver={(event) => {
        event.preventDefault()
        event.dataTransfer.dropEffect = "copy"
      }}
      onContextMenu={readOnly ? undefined : handleContextMenu}
    >
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodesChange={handleNodesChange}
        onNodeDragStart={handleNodeDragStart}
        onNodeDragStop={(_event, node) => handleNodeDragStop(node)}
        onNodeClick={(_event, node) => {
          const isGroup = graph.groups.some((group) => group.id === node.id)
          useGraphStore
            .getState()
            .setSelection({ type: isGroup ? "group" : "node", id: node.id })
        }}
        onEdgeClick={(_event, edge) => {
          useGraphStore.getState().setSelection({ type: "edge", id: edge.id })
        }}
        onPaneClick={() => {
          useGraphStore.getState().setSelection(null)
          useGraphStore.getState().clearHighlight()
        }}
        onConnect={(connection) => {
          if (!connection.source || !connection.target) return
          const result = useGraphStore
            .getState()
            .connect(connection.source, connection.target)
          if (!result.ok && result.message) {
            toast.error(result.message)
          }
        }}
        connectionLineType={ConnectionLineType.SmoothStep}
        connectionLineStyle={{ stroke: "#8b93a1", strokeWidth: 1.4 }}
        snapToGrid
        snapGrid={[16, 16]}
        fitView
        fitViewOptions={{ padding: 40, maxZoom: 1 }}
        minZoom={0.2}
        maxZoom={2}
        nodesDraggable={!readOnly}
        nodesConnectable={!readOnly}
        elementsSelectable
        deleteKeyCode={null}
        panOnDrag
        zoomOnScroll
        proOptions={{ hideAttribution: true }}
        defaultEdgeOptions={{ type: "smoothstep" }}
        className="eraser-canvas"
      >
        <Background
          id="dots"
          variant={BackgroundVariant.Dots}
          gap={24}
          size={1}
          color="#2c3037"
        />
        <CanvasControls />
        {!compact && !readOnly ? (
          <Panel position="top-left" className="!m-0">
            <div className="flex items-start gap-2">
              <div className="mt-4 ml-4 flex flex-col gap-1 rounded-xl border border-rule-strong bg-panel/95 p-1.5 shadow-xl backdrop-blur">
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
                      className="rounded-lg"
                    >
                      <Icon icon={MessageSquare} />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="right">AI chat</TooltipContent>
                </Tooltip>
                <span className="mx-1 h-px bg-rule" aria-hidden="true" />
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Add component"
                      onClick={() => setCommandOpen(true)}
                      className="rounded-lg"
                    >
                      <Icon icon={Plus} />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="right">Add component</TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant={paletteOpen ? "secondary" : "ghost"}
                      size="icon-sm"
                      aria-label="Components"
                      onClick={() => setPaletteOpen((open) => !open)}
                      className="rounded-lg"
                    >
                      <Icon icon={Boxes} />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="right">Components</TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Add container"
                      onClick={addGroupAtCenter}
                      className="rounded-lg"
                    >
                      <Icon icon={Frame} />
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
                      className="rounded-lg"
                    >
                      <Icon icon={LayoutGrid} />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="right">Auto-layout</TooltipContent>
                </Tooltip>
                <span className="mx-1 h-px bg-rule" aria-hidden="true" />
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Undo"
                      disabled={past.length === 0}
                      onClick={() => useGraphStore.getState().undo()}
                      className="rounded-lg"
                    >
                      <Icon icon={Undo2} />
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
                      className="rounded-lg"
                    >
                      <Icon icon={Redo2} />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="right">Redo</TooltipContent>
                </Tooltip>
              </div>
              {paletteOpen ? (
                <div className="mt-4 h-[min(520px,calc(100vh-120px))] w-60 overflow-hidden rounded-xl border border-rule-strong bg-panel shadow-2xl">
                  <Palette
                    onAdd={(kind) => {
                      addAtCenter(kind)
                      setPaletteOpen(false)
                    }}
                  />
                </div>
              ) : null}
            </div>
          </Panel>
        ) : null}
        {graph.nodes.length === 0 && graph.groups.length === 0 ? (
          <Panel position="top-center" className="!mt-28">
            <div className="flex max-w-sm flex-col items-center gap-1.5 rounded-xl border border-rule-strong bg-panel/90 px-5 py-4 text-center">
              <p className="text-[13px] leading-5 font-medium text-ink">
                {readOnly ? "This diagram is empty." : "Start from a sentence."}
              </p>
              <p className="text-[12px] leading-5 text-graphite">
                {readOnly
                  ? "Nothing has been drawn on this diagram yet."
                  : "Describe the product in AI chat on the right, or press + to place a component."}
              </p>
            </div>
          </Panel>
        ) : null}
        {!compact ? (
          <Panel position="bottom-center" className="!mb-3">
            <div className="flex items-center gap-1 rounded-xl border border-rule-strong bg-panel/95 p-1 shadow-xl backdrop-blur">
              <Button
                variant="ghost"
                size="sm"
                onClick={onCopyLink}
                className="h-8 gap-2 rounded-lg px-3 text-[12px]"
              >
                <Icon icon={Copy} size={14} />
                Copy link
              </Button>
            </div>
          </Panel>
        ) : null}
      </ReactFlow>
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
                <ContextMenuItem onSelect={() => setCommandOpen(true)}>
                  Add component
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
