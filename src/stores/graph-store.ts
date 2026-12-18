"use client"

import { create } from "zustand"

import {
  createAnnotation,
  createEdge,
  createGroup,
  createNode,
  emptyGraph,
} from "@/lib/graph/factory"
import { snap } from "@/lib/graph/flow-adapter"
import { layoutGraph } from "@/lib/graph/layout"
import {
  ElementColor,
  Graph,
  GroupType,
  NodeKind,
  NodeProps,
  EdgeProtocol,
  ScaleTier,
  type AnnotationKind,
  type GraphAnnotation,
} from "@/lib/graph/schema"
import type { Severity } from "@/lib/rules/types"

export type GraphSelection =
  | { type: "node"; id: string }
  | { type: "edge"; id: string }
  | { type: "group"; id: string }
  | { type: "annotation"; id: string }
  | null

export interface Highlight {
  ids: string[]
  severity: Severity
}

interface GraphState {
  graph: Graph
  title: string
  scaleTier: ScaleTier
  dirty: boolean
  selection: GraphSelection
  highlight: Highlight | null
  editingAnnotationId: string | null
  past: Graph[]
  future: Graph[]

  init: (input: { graph: Graph; title?: string; scaleTier?: ScaleTier }) => void
  setGraph: (graph: Graph, options?: { history?: boolean }) => void
  setTitle: (title: string) => void
  setTier: (tier: ScaleTier) => void
  setDocument: (document: string) => void
  setDirty: (dirty: boolean) => void
  markSaved: () => void

  beginHistory: () => void
  addNode: (kind: NodeKind, position: { x: number; y: number }) => string
  addGroup: (type: GroupType, position: { x: number; y: number }) => string
  updateNode: (
    id: string,
    patch: {
      label?: string
      detail?: string | null
      icon?: string | null
      props?: Partial<NodeProps>
      color?: ElementColor | null
    },
  ) => void
  setNodePosition: (id: string, position: { x: number; y: number }) => void
  setGroupPosition: (id: string, position: { x: number; y: number }) => void
  moveGroupBy: (id: string, delta: { x: number; y: number }) => void
  setParent: (nodeId: string, groupId: string | null) => void
  updateGroup: (
    id: string,
    patch: {
      label?: string
      size?: { width: number; height: number }
      color?: ElementColor | null
    },
  ) => void
  updateEdge: (
    id: string,
    patch: { protocol?: EdgeProtocol; async?: boolean; label?: string },
  ) => void
  connect: (
    source: string,
    target: string,
    options?: {
      sourceHandle?: string
      targetHandle?: string
      arrowEnd?: boolean
      freeform?: boolean
      color?: ElementColor
    },
  ) => { ok: boolean; message?: string }
  reconnectEdge: (
    id: string,
    connection: { source: string; target: string; sourceHandle?: string | null; targetHandle?: string | null },
  ) => void
  addAnnotation: (
    kind: AnnotationKind,
    position: { x: number; y: number },
    overrides?: Partial<Omit<GraphAnnotation, "kind" | "position">>,
  ) => string
  updateAnnotation: (
    id: string,
    patch: Partial<Omit<GraphAnnotation, "id" | "kind">>,
  ) => void
  setAnnotationPosition: (id: string, position: { x: number; y: number }) => void
  setAnnotationSize: (id: string, size: { width: number; height: number }) => void
  setAnnotationText: (id: string, text: string) => void
  setEditingAnnotation: (id: string | null) => void
  duplicateAnnotation: (id: string) => void
  removeAnnotation: (id: string) => void
  duplicateNode: (id: string) => void
  removeNode: (id: string) => void
  removeEdge: (id: string) => void
  removeSelection: () => void
  applyLayout: () => void

  setSelection: (selection: GraphSelection) => void
  highlightFinding: (ids: string[], severity: Severity) => void
  clearHighlight: () => void

  undo: () => void
  redo: () => void
}

const HISTORY_LIMIT = 50

function withHistory(state: GraphState, graph: Graph) {
  return {
    graph,
    dirty: true,
    past: [...state.past, state.graph].slice(-HISTORY_LIMIT),
    future: [],
  }
}

function descendantGroups(groups: Graph["groups"], rootId: string): Set<string> {
  const result = new Set<string>([rootId])
  let changed = true
  while (changed) {
    changed = false
    for (const group of groups) {
      if (group.parentId && result.has(group.parentId) && !result.has(group.id)) {
        result.add(group.id)
        changed = true
      }
    }
  }
  return result
}

export const useGraphStore = create<GraphState>()((set, get) => ({
  graph: emptyGraph(),
  title: "Untitled File",
  scaleTier: "prototype",
  dirty: false,
  selection: null,
  highlight: null,
  editingAnnotationId: null,
  past: [],
  future: [],

  init: ({ graph, title = "Untitled File", scaleTier = "prototype" }) =>
    set({
      graph: { ...graph, document: graph.document ?? "" },
      title,
      scaleTier,
      dirty: false,
      selection: null,
      highlight: null,
      editingAnnotationId: null,
      past: [],
      future: [],
    }),

  setGraph: (graph, options = { history: true }) =>
    set((state) =>
      options.history === false
        ? { graph: { ...graph, document: graph.document ?? "" }, dirty: false }
        : withHistory(state, { ...graph, document: graph.document ?? "" }),
    ),

  setTitle: (title) => set({ title, dirty: true }),

  setTier: (scaleTier) => set({ scaleTier, dirty: true }),

  setDocument: (document) =>
    set((state) => ({
      graph: { ...state.graph, document: document.slice(0, 50_000) },
      dirty: true,
    })),

  setDirty: (dirty) => set({ dirty }),

  markSaved: () => set({ dirty: false }),

  beginHistory: () =>
    set((state) => ({
      past: [...state.past, state.graph].slice(-HISTORY_LIMIT),
      future: [],
    })),

  addNode: (kind, position) => {
    const node = createNode(kind, { x: snap(position.x), y: snap(position.y) })
    set((state) =>
      withHistory(state, { ...state.graph, nodes: [...state.graph.nodes, node] }),
    )
    set({ selection: { type: "node", id: node.id }, highlight: null })
    return node.id
  },

  addGroup: (type, position) => {
    const group = createGroup(type, { x: snap(position.x), y: snap(position.y) })
    set((state) =>
      withHistory(state, { ...state.graph, groups: [...state.graph.groups, group] }),
    )
    set({ selection: { type: "group", id: group.id }, highlight: null })
    return group.id
  },

  updateNode: (id, patch) =>
    set((state) =>
      withHistory(state, {
        ...state.graph,
        nodes: state.graph.nodes.map((node) =>
          node.id === id
            ? {
                ...node,
                ...(patch.label !== undefined ? { label: patch.label.slice(0, 60) } : {}),
                ...(patch.detail !== undefined
                  ? { detail: patch.detail ? patch.detail.slice(0, 160) : undefined }
                  : {}),
                ...(patch.icon !== undefined
                  ? { icon: patch.icon ? patch.icon.slice(0, 80) : undefined }
                  : {}),
                ...(patch.color !== undefined
                  ? { color: patch.color ?? undefined }
                  : {}),
                props: { ...node.props, ...patch.props },
              }
            : node,
        ),
      }),
    ),

  setNodePosition: (id, position) =>
    set((state) => ({
      graph: {
        ...state.graph,
        nodes: state.graph.nodes.map((node) =>
          node.id === id
            ? { ...node, position: { x: snap(position.x), y: snap(position.y) } }
            : node,
        ),
        edges: state.graph.edges.map((edge) =>
          edge.source === id || edge.target === id
            ? { ...edge, routing: undefined }
            : edge,
        ),
      },
      dirty: true,
    })),

  setGroupPosition: (id, position) =>
    set((state) => ({
      graph: {
        ...state.graph,
        groups: state.graph.groups.map((group) =>
          group.id === id
            ? { ...group, position: { x: snap(position.x), y: snap(position.y) } }
            : group,
        ),
      },
      dirty: true,
    })),

  moveGroupBy: (id, delta) =>
    set((state) => {
      const ids = descendantGroups(state.graph.groups, id)
      const movedNodes = state.graph.nodes.filter(
        (node) => node.parentId && ids.has(node.parentId),
      )
      return {
        graph: {
          ...state.graph,
          groups: state.graph.groups.map((group) =>
            ids.has(group.id)
              ? {
                  ...group,
                  position: {
                    x: snap(group.position.x + delta.x),
                    y: snap(group.position.y + delta.y),
                  },
                }
              : group,
          ),
          nodes: state.graph.nodes.map((node) =>
            node.parentId && ids.has(node.parentId)
              ? {
                  ...node,
                  position: {
                    x: snap(node.position.x + delta.x),
                    y: snap(node.position.y + delta.y),
                  },
                }
              : node,
          ),
          edges: state.graph.edges.map((edge) => {
            const affected = movedNodes.some(
              (node) => node.id === edge.source || node.id === edge.target,
            )
            return affected ? { ...edge, routing: undefined } : edge
          }),
        },
        dirty: true,
      }
    }),

  setParent: (nodeId, groupId) =>
    set((state) => {
      if (groupId && !state.graph.groups.some((group) => group.id === groupId)) return state
      return withHistory(state, {
        ...state.graph,
        nodes: state.graph.nodes.map((node) =>
          node.id === nodeId ? { ...node, parentId: groupId ?? undefined } : node,
        ),
      })
    }),

  updateGroup: (id, patch) =>
    set((state) =>
      withHistory(state, {
        ...state.graph,
        groups: state.graph.groups.map((group) =>
          group.id === id
            ? {
                ...group,
                ...(patch.label !== undefined ? { label: patch.label.slice(0, 60) } : {}),
                ...(patch.color !== undefined
                  ? { color: patch.color ?? undefined }
                  : {}),
                size: patch.size ?? group.size,
              }
            : group,
        ),
      }),
    ),

  updateEdge: (id, patch) =>
    set((state) =>
      withHistory(state, {
        ...state.graph,
        edges: state.graph.edges.map((edge) =>
          edge.id === id
            ? {
                ...edge,
                protocol: patch.protocol ?? edge.protocol,
                async: patch.async ?? edge.async,
                label:
                  patch.label !== undefined
                    ? patch.label.slice(0, 60) || undefined
                    : edge.label,
              }
            : edge,
        ),
      }),
    ),

  connect: (source, target, options = {}) => {
    const state = get()
    if (source === target) {
      return { ok: false, message: "A component can't connect to itself." }
    }
    const sourceExists =
      state.graph.nodes.some((node) => node.id === source) ||
      (state.graph.annotations ?? []).some((annotation) => annotation.id === source)
    const targetExists =
      state.graph.nodes.some((node) => node.id === target) ||
      (state.graph.annotations ?? []).some((annotation) => annotation.id === target)
    if (!sourceExists || !targetExists) {
      return { ok: false, message: "That connection points at a missing element." }
    }
    const duplicate = state.graph.edges.some(
      (edge) =>
        edge.source === source &&
        edge.target === target &&
        edge.sourceHandle === options.sourceHandle &&
        edge.targetHandle === options.targetHandle,
    )
    if (duplicate) {
      return { ok: false, message: "That connection already exists." }
    }
    const isAnnotation = (id: string) =>
      (state.graph.annotations ?? []).some((annotation) => annotation.id === id)
    const freeform = options.freeform ?? (isAnnotation(source) || isAnnotation(target))
    const edge = createEdge(source, target, {
      sourceHandle: options.sourceHandle,
      targetHandle: options.targetHandle,
      freeform: freeform || undefined,
      arrowEnd: freeform ? options.arrowEnd ?? true : undefined,
      color: options.color,
    })
    set((current) =>
      withHistory(current, {
        ...current.graph,
        edges: [...current.graph.edges, edge],
      }),
    )
    set({
      selection: { type: "edge", id: edge.id },
      highlight: null,
      editingAnnotationId: null,
    })
    return { ok: true }
  },

  reconnectEdge: (id, connection) =>
    set((state) =>
      withHistory(state, {
        ...state.graph,
        edges: state.graph.edges.map((edge) =>
          edge.id === id
            ? {
                ...edge,
                source: connection.source,
                target: connection.target,
                sourceHandle: connection.sourceHandle ?? undefined,
                targetHandle: connection.targetHandle ?? undefined,
              }
            : edge,
        ),
      }),
    ),

  addAnnotation: (kind, position, overrides = {}) => {
    const annotation = createAnnotation(kind, position, overrides)
    set((state) =>
      withHistory(state, {
        ...state.graph,
        annotations: [...(state.graph.annotations ?? []), annotation],
      }),
    )
    set({ selection: { type: "annotation", id: annotation.id }, highlight: null })
    return annotation.id
  },

  updateAnnotation: (id, patch) =>
    set((state) =>
      withHistory(state, {
        ...state.graph,
        annotations: (state.graph.annotations ?? []).map((annotation) =>
          annotation.id === id ? { ...annotation, ...patch } : annotation,
        ),
      }),
    ),

  setAnnotationPosition: (id, position) =>
    set((state) => ({
      graph: {
        ...state.graph,
        annotations: (state.graph.annotations ?? []).map((annotation) =>
          annotation.id === id
            ? {
                ...annotation,
                position: { x: snap(position.x), y: snap(position.y) },
              }
            : annotation,
        ),
      },
      dirty: true,
    })),

  setAnnotationSize: (id, size) =>
    set((state) => ({
      graph: {
        ...state.graph,
        annotations: (state.graph.annotations ?? []).map((annotation) =>
          annotation.id === id
            ? {
                ...annotation,
                size: {
                  width: Math.max(16, Math.round(size.width)),
                  height: Math.max(16, Math.round(size.height)),
                },
              }
            : annotation,
        ),
      },
      dirty: true,
    })),

  setAnnotationText: (id, text) =>
    set((state) => ({
      graph: {
        ...state.graph,
        annotations: (state.graph.annotations ?? []).map((annotation) =>
          annotation.id === id
            ? { ...annotation, text: text.slice(0, 20_000) }
            : annotation,
        ),
      },
      dirty: true,
    })),

  setEditingAnnotation: (editingAnnotationId) => set({ editingAnnotationId }),

  duplicateAnnotation: (id) => {
    const state = get()
    const original = (state.graph.annotations ?? []).find(
      (annotation) => annotation.id === id,
    )
    if (!original) return
    const copy = createAnnotation(
      original.kind,
      { x: original.position.x + 24, y: original.position.y + 24 },
      {
        size: original.size,
        points: original.points,
        text: original.text,
        color: original.color,
        icon: original.icon,
        src: original.src,
        language: original.language,
        device: original.device,
        fontSize: original.fontSize,
        strokeStyle: original.strokeStyle,
      },
    )
    set((current) =>
      withHistory(current, {
        ...current.graph,
        annotations: [...(current.graph.annotations ?? []), copy],
      }),
    )
    set({ selection: { type: "annotation", id: copy.id }, highlight: null })
  },

  removeAnnotation: (id) =>
    set((state) =>
      withHistory(state, {
        ...state.graph,
        annotations: (state.graph.annotations ?? []).filter(
          (annotation) => annotation.id !== id,
        ),
        edges: state.graph.edges.filter(
          (edge) => edge.source !== id && edge.target !== id,
        ),
      }),
    ),

  duplicateNode: (id) => {
    const state = get()
    const original = state.graph.nodes.find((node) => node.id === id)
    if (!original) return
    const copy = createNode(
      original.kind,
      {
        x: original.position.x + 32,
        y: original.position.y + 32,
      },
      {
        label: `${original.label} copy`.slice(0, 60),
        props: original.props,
        parentId: original.parentId,
        color: original.color,
      },
    )
    set((current) =>
      withHistory(current, {
        ...current.graph,
        nodes: [...current.graph.nodes, copy],
      }),
    )
    set({ selection: { type: "node", id: copy.id }, highlight: null })
  },

  removeNode: (id) =>
    set((state) => {
      const isGroup = state.graph.groups.some((group) => group.id === id)
      if (isGroup) {
        return withHistory(state, {
          ...state.graph,
          groups: state.graph.groups
            .filter((group) => group.id !== id)
            .map((group) =>
              group.parentId === id ? { ...group, parentId: undefined } : group,
            ),
          nodes: state.graph.nodes.map((node) =>
            node.parentId === id ? { ...node, parentId: undefined } : node,
          ),
        })
      }
      return withHistory(state, {
        ...state.graph,
        nodes: state.graph.nodes.filter((node) => node.id !== id),
        edges: state.graph.edges.filter(
          (edge) => edge.source !== id && edge.target !== id,
        ),
      })
    }),

  removeEdge: (id) =>
    set((state) =>
      withHistory(state, {
        ...state.graph,
        edges: state.graph.edges.filter((edge) => edge.id !== id),
      }),
    ),

  removeSelection: () => {
    const { selection } = get()
    if (!selection) return
    if (selection.type === "edge") {
      get().removeEdge(selection.id)
    } else if (selection.type === "annotation") {
      get().removeAnnotation(selection.id)
    } else {
      get().removeNode(selection.id)
    }
    set({ selection: null, highlight: null, editingAnnotationId: null })
  },

  applyLayout: () =>
    set((state) => {
      if (state.graph.nodes.length === 0 && state.graph.groups.length === 0) return state
      const laid = layoutGraph(state.graph)
      return withHistory(state, {
        ...laid,
        edges: laid.edges.map((edge) => ({ ...edge, routing: undefined })),
      })
    }),

  setSelection: (selection) => set({ selection }),

  highlightFinding: (ids, severity) =>
    set({ highlight: { ids, severity }, selection: null }),

  clearHighlight: () => set({ highlight: null }),

  undo: () =>
    set((state) => {
      const previous = state.past[state.past.length - 1]
      if (!previous) return state
      return {
        graph: previous,
        past: state.past.slice(0, -1),
        future: [state.graph, ...state.future].slice(0, HISTORY_LIMIT),
        dirty: true,
        selection: null,
        highlight: null,
        editingAnnotationId: null,
      }
    }),

  redo: () =>
    set((state) => {
      const next = state.future[0]
      if (!next) return state
      return {
        graph: next,
        past: [...state.past, state.graph].slice(-HISTORY_LIMIT),
        future: state.future.slice(1),
        dirty: true,
        selection: null,
        highlight: null,
        editingAnnotationId: null,
      }
    }),
}))
