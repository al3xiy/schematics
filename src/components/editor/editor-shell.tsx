"use client"

import dynamic from "next/dynamic"
import { useRouter } from "next/navigation"
import { useCallback, useEffect, useRef, useState } from "react"
import { z } from "zod"
import { toast } from "sonner"

import { createDesign, togglePublic, updateDesign } from "@/app/actions/designs"
import { Button } from "@/components/ui/button"
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { useMediaQuery } from "@/hooks/use-media-query"
import { Graph, ScaleTier, type Graph as GraphType, type NodeKind, type ScaleTier as Tier } from "@/lib/graph/schema"
import { useGraphStore } from "@/stores/graph-store"
import { GenerateDialog } from "./generate-dialog"
import { Palette } from "./palette"
import { RightPanel, type RightTab } from "./right-panel"
import { SignInDialog } from "./sign-in-dialog"
import { TopBar } from "./top-bar"

const EditorCanvas = dynamic(
  () => import("./canvas").then((module) => module.EditorCanvas),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full items-center justify-center bg-sheet">
        <Skeleton className="h-full w-full rounded-none" />
      </div>
    ),
  },
)

const DRAFT_KEY = "schematics:draft"

const draftSchema = z.object({
  title: z.string().max(120),
  scaleTier: ScaleTier,
  graph: Graph,
  savedAt: z.string().optional(),
})

export interface EditorShellProps {
  designId?: string
  initialTitle: string
  initialGraph: GraphType
  initialTier: Tier
  initialRevision: number
  initialUpdatedAt: string
  isAuthenticated: boolean
  authorName: string
  initialIsPublic?: boolean
  viewer?: boolean
  loadDraft?: boolean
  persistGuestDraft?: boolean
}

function CanvasSkeleton() {
  return (
    <div className="flex h-svh w-full flex-col bg-sheet">
      <div className="flex h-14 items-center justify-between border-b border-rule px-4">
        <Skeleton className="h-5 w-32 rounded-none" />
        <Skeleton className="h-8 w-24 rounded-none" />
      </div>
      <div className="flex flex-1">
        <div className="hidden w-60 border-r border-rule p-4 md:block">
          <Skeleton className="mb-4 h-8 w-full rounded-none" />
          {Array.from({ length: 8 }).map((_, index) => (
            <Skeleton key={index} className="mb-2 h-7 w-full rounded-none" />
          ))}
        </div>
        <Skeleton className="m-4 h-full flex-1 rounded-none" />
        <div className="hidden w-80 border-l border-rule p-4 md:block">
          <Skeleton className="mb-4 h-8 w-full rounded-none" />
          <Skeleton className="h-32 w-full rounded-none" />
        </div>
      </div>
    </div>
  )
}

export function EditorShell({
  designId,
  initialTitle,
  initialGraph,
  initialTier,
  initialRevision,
  initialUpdatedAt,
  isAuthenticated,
  authorName,
  initialIsPublic = false,
  viewer = false,
  loadDraft = false,
  persistGuestDraft = false,
}: EditorShellProps) {
  const router = useRouter()
  const compact = useMediaQuery("(max-width: 1023px)")
  const [ready, setReady] = useState(false)
  const [revision, setRevision] = useState(initialRevision)
  const [lastSavedAt, setLastSavedAt] = useState(initialUpdatedAt)
  const [isPublic, setIsPublic] = useState(initialIsPublic)
  const [activeTab, setActiveTab] = useState<RightTab>("properties")
  const [authPrompt, setAuthPrompt] = useState<"save" | "ai" | null>(null)
  const [generateOpen, setGenerateOpen] = useState(false)
  const [paletteSheet, setPaletteSheet] = useState(false)
  const [panelSheet, setPanelSheet] = useState(false)
  const [savingExplicit, setSavingExplicit] = useState(false)

  const initialized = useRef(false)
  const autosaveCount = useRef(0)
  const changeVersion = useRef(0)
  const busy = useRef(false)
  const saveHandlerRef = useRef<() => void>(() => {})
  const addHandlerRef = useRef<(kind: NodeKind) => void>(() => {})

  const graph = useGraphStore((state) => state.graph)
  const title = useGraphStore((state) => state.title)
  const tier = useGraphStore((state) => state.scaleTier)
  const dirty = useGraphStore((state) => state.dirty)

  useEffect(() => {
    if (initialized.current) return
    initialized.current = true

    let next = {
      graph: initialGraph,
      title: initialTitle,
      scaleTier: initialTier,
    }

    if (loadDraft && typeof window !== "undefined") {
      try {
        const raw = window.localStorage.getItem(DRAFT_KEY)
        if (raw) {
          const parsed = draftSchema.safeParse(JSON.parse(raw))
          if (parsed.success && parsed.data.graph.nodes.length + parsed.data.graph.groups.length > 0) {
            next = {
              graph: parsed.data.graph,
              title: parsed.data.title,
              scaleTier: parsed.data.scaleTier,
            }
          }
        }
      } catch {
        // An unreadable draft should not block the editor.
      }
    }

    useGraphStore.getState().init(next)
    setReady(true)
  }, [initialGraph, initialTitle, initialTier, loadDraft])

  useEffect(() => {
    if (!ready) return
    changeVersion.current += 1
  }, [graph, title, tier, ready])

  // Guest draft: localStorage, debounced, validated on read.
  useEffect(() => {
    if (!ready || !persistGuestDraft || isAuthenticated) return
    const timer = setTimeout(() => {
      if (typeof window === "undefined") return
      try {
        window.localStorage.setItem(
          DRAFT_KEY,
          JSON.stringify({
            title,
            scaleTier: tier,
            graph,
            savedAt: new Date().toISOString(),
          }),
        )
      } catch {
        // Storage can be full or disabled; the canvas still works.
      }
    }, 300)
    return () => clearTimeout(timer)
  }, [graph, title, tier, ready, persistGuestDraft, isAuthenticated])

  const registerAdd = useCallback((add: (kind: NodeKind) => void) => {
    addHandlerRef.current = add
  }, [])

  const handleTogglePublic = async (next: boolean) => {
    if (!designId) return false
    const result = await togglePublic({ designId, isPublic: next })
    if (!result.ok) {
      toast.error(result.error)
      return false
    }
    setIsPublic(result.data.isPublic)
    return true
  }

  const handleExport = async () => {
    if (!designId) return
    try {
      const response = await fetch(`/api/designs/${designId}/pdf`)
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as
          | { error?: string }
          | null
        throw new Error(data?.error ?? "Couldn't export the PDF. Try again.")
      }
      const blob = await response.blob()
      const disposition = response.headers.get("Content-Disposition") ?? ""
      const match = disposition.match(/filename="([^"]+)"/)
      const filename = match?.[1] ?? "schematics.pdf"
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement("a")
      anchor.href = url
      anchor.download = filename
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      URL.revokeObjectURL(url)
      toast.success("Exported")
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Couldn't export the PDF. Try again.",
      )
    }
  }

  const handleSave = async () => {
    if (viewer) return
    if (!isAuthenticated) {
      setAuthPrompt("save")
      return
    }
    if (busy.current) return
    busy.current = true
    setSavingExplicit(true)
    const state = useGraphStore.getState()

    try {
      if (designId) {
        const result = await updateDesign({
          designId,
          title: state.title,
          scaleTier: state.scaleTier,
          graph: state.graph,
          snapshot: true,
        })
        if (!result.ok) {
          toast.error(result.error)
          return
        }
        setRevision(result.data.revision)
        setLastSavedAt(result.data.updatedAt)
        autosaveCount.current = 0
        state.markSaved()
        toast.success("Saved")
      } else {
        const result = await createDesign({
          title: state.title,
          scaleTier: state.scaleTier,
          graph: state.graph,
        })
        if (!result.ok) {
          toast.error(result.error)
          return
        }
        state.markSaved()
        if (typeof window !== "undefined") {
          window.localStorage.removeItem(DRAFT_KEY)
        }
        toast.success("Saved")
        router.push(`/design/${result.data.id}`)
      }
    } finally {
      busy.current = false
      setSavingExplicit(false)
    }
  }

  useEffect(() => {
    saveHandlerRef.current = () => {
      void handleSave()
    }
  })

  // Autosave for signed-in saved designs, debounced at 2 seconds.
  useEffect(() => {
    if (!ready || !isAuthenticated || !designId || viewer || !dirty) return
    const timer = setTimeout(async () => {
      if (busy.current) return
      busy.current = true
      const versionAtStart = changeVersion.current
      const state = useGraphStore.getState()
      const nextCount = autosaveCount.current + 1
      const snapshot = nextCount % 20 === 0

      const result = await updateDesign({
        designId,
        title: state.title,
        scaleTier: state.scaleTier,
        graph: state.graph,
        snapshot,
      })
      busy.current = false

      if (!result.ok) {
        toast.error(result.error)
        return
      }

      autosaveCount.current = nextCount
      setLastSavedAt(result.data.updatedAt)
      if (snapshot) setRevision(result.data.revision)
      if (versionAtStart === changeVersion.current) {
        useGraphStore.getState().markSaved()
      }
    }, 2000)

    return () => clearTimeout(timer)
  }, [graph, title, tier, dirty, ready, isAuthenticated, designId, viewer])

  useEffect(() => {
    if (!dirty) return
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ""
    }
    window.addEventListener("beforeunload", handler)
    return () => window.removeEventListener("beforeunload", handler)
  }, [dirty])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target
      const typing =
        target instanceof HTMLElement &&
        target.closest("input, textarea, select, [contenteditable=true]") !== null
      const meta = event.metaKey || event.ctrlKey

      if (meta && event.key.toLowerCase() === "s") {
        event.preventDefault()
        saveHandlerRef.current()
        return
      }

      if (typing) return

      if (meta && event.key.toLowerCase() === "z") {
        event.preventDefault()
        if (event.shiftKey) {
          useGraphStore.getState().redo()
        } else {
          useGraphStore.getState().undo()
        }
        return
      }

      if (event.key === "Delete" || event.key === "Backspace") {
        if (useGraphStore.getState().selection) {
          event.preventDefault()
          useGraphStore.getState().removeSelection()
        }
        return
      }

      if (event.key === "Escape") {
        useGraphStore.getState().setSelection(null)
        useGraphStore.getState().clearHighlight()
      }
    }

    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  if (!ready) return <CanvasSkeleton />

  const canvasProps = {
    author: viewer ? "Shared" : authorName,
    revision,
    savedAt: lastSavedAt,
    readOnly: viewer || compact,
    compact,
  }

  if (viewer) {
    return (
      <div className="flex h-svh flex-col overflow-hidden bg-sheet">
        <TopBar
          viewer
          compact={compact}
          isAuthenticated={isAuthenticated}
          designId={designId}
          isPublic={isPublic}
          saving={false}
          onSave={() => {}}
          onTogglePublic={handleTogglePublic}
          onExport={handleExport}
          onGenerate={() => {}}
        />
        <div className="min-h-0 flex-1">
          {compact ? (
            <>
              <div className="flex items-center justify-between gap-3 border-b border-rule px-4 py-2">
                <span className="caption">Editing works best on a larger screen.</span>
                <Button variant="outline" size="sm" onClick={() => setPanelSheet(true)}>
                  Review
                </Button>
              </div>
              <div className="h-[calc(100%-45px)]">
                <EditorCanvas
                  {...canvasProps}
                  onRegisterAdd={registerAdd}
                  onExplainNode={(id) => {
                    useGraphStore.getState().setSelection({ type: "node", id })
                    setPanelSheet(true)
                  }}
                />
              </div>
              <Sheet open={panelSheet} onOpenChange={setPanelSheet}>
                <SheetContent side="right" className="w-[360px] max-w-[92vw] p-0">
                  <SheetHeader className="sr-only">
                    <SheetTitle>Panel</SheetTitle>
                    <SheetDescription>Read-only properties and review.</SheetDescription>
                  </SheetHeader>
                  <RightPanel
                    activeTab="review"
                    onTabChange={() => {}}
                    isAuthenticated={isAuthenticated}
                    designId={designId}
                    readOnly
                  />
                </SheetContent>
              </Sheet>
            </>
          ) : (
            <ResizablePanelGroup orientation="horizontal">
              <ResizablePanel defaultSize="70" minSize={360}>
                <EditorCanvas {...canvasProps} onRegisterAdd={registerAdd} />
              </ResizablePanel>
              <ResizableHandle />
              <ResizablePanel defaultSize={340} minSize={280} maxSize={400}>
                <RightPanel
                  activeTab={activeTab}
                  onTabChange={setActiveTab}
                  isAuthenticated={isAuthenticated}
                  designId={designId}
                  onRequireAuth={() => setAuthPrompt("ai")}
                  readOnly
                />
              </ResizablePanel>
            </ResizablePanelGroup>
          )}
        </div>
        <SignInDialog
          open={authPrompt !== null}
          onOpenChange={(open) => !open && setAuthPrompt(null)}
          reason={authPrompt ?? "ai"}
        />
      </div>
    )
  }

  const rightPanel = (
    <RightPanel
      activeTab={activeTab}
      onTabChange={setActiveTab}
      isAuthenticated={isAuthenticated}
      designId={designId}
      onRequireAuth={() => setAuthPrompt("ai")}
      readOnly={compact}
    />
  )

  return (
    <div className="flex h-svh flex-col overflow-hidden bg-sheet">
      <TopBar
        compact={compact}
        isAuthenticated={isAuthenticated}
        designId={designId}
        isPublic={isPublic}
        saving={savingExplicit}
        onSave={handleSave}
        onTogglePublic={handleTogglePublic}
        onExport={handleExport}
        onGenerate={() => {
          if (!isAuthenticated) {
            setAuthPrompt("ai")
            return
          }
          setGenerateOpen(true)
        }}
      />

      {compact ? (
        <div className="flex items-center justify-between gap-3 border-b border-rule px-4 py-2">
          <span className="caption">Editing works best on a larger screen.</span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setPaletteSheet(true)}>
              Components
            </Button>
            <Button variant="outline" size="sm" onClick={() => setPanelSheet(true)}>
              Review
            </Button>
          </div>
        </div>
      ) : null}

      <div className="min-h-0 flex-1">
        {compact ? (
          <EditorCanvas
            {...canvasProps}
            onRegisterAdd={registerAdd}
            onExplainNode={(id) => {
              useGraphStore.getState().setSelection({ type: "node", id })
              setPanelSheet(true)
            }}
          />
        ) : (
          <ResizablePanelGroup orientation="horizontal">
            <ResizablePanel defaultSize="20" minSize={200} maxSize={400}>
              <Palette onAdd={(kind) => addHandlerRef.current(kind)} />
            </ResizablePanel>
            <ResizableHandle />
            <ResizablePanel defaultSize="56" minSize={360}>
              <EditorCanvas
                {...canvasProps}
                onRegisterAdd={registerAdd}
                onExplainNode={(id) => {
                  useGraphStore.getState().setSelection({ type: "node", id })
                  setActiveTab("tradeoffs")
                }}
              />
            </ResizablePanel>
            <ResizableHandle />
            <ResizablePanel defaultSize="24" minSize={280} maxSize={400}>
              {rightPanel}
            </ResizablePanel>
          </ResizablePanelGroup>
        )}
      </div>

      <Sheet open={paletteSheet} onOpenChange={setPaletteSheet}>
        <SheetContent side="left" className="w-[320px] max-w-[92vw] p-0">
          <SheetHeader className="sr-only">
            <SheetTitle>Components</SheetTitle>
            <SheetDescription>Read-only component catalog.</SheetDescription>
          </SheetHeader>
          <Palette onAdd={() => {}} disabled />
        </SheetContent>
      </Sheet>

      <Sheet open={panelSheet} onOpenChange={setPanelSheet}>
        <SheetContent side="right" className="w-[360px] max-w-[92vw] p-0">
          <SheetHeader className="sr-only">
            <SheetTitle>Panel</SheetTitle>
            <SheetDescription>Read-only properties and review.</SheetDescription>
          </SheetHeader>
          <RightPanel
            activeTab="review"
            onTabChange={() => {}}
            isAuthenticated={isAuthenticated}
            designId={designId}
            readOnly
          />
        </SheetContent>
      </Sheet>

      <SignInDialog
        open={authPrompt !== null}
        onOpenChange={(open) => !open && setAuthPrompt(null)}
        reason={authPrompt ?? "ai"}
      />
      <GenerateDialog
        open={generateOpen}
        onOpenChange={setGenerateOpen}
        onApply={(graph) => {
          const state = useGraphStore.getState()
          state.setGraph(graph)
          state.setSelection(null)
          state.clearHighlight()
          setTimeout(() => {
            window.dispatchEvent(new CustomEvent("schematics:fit-view"))
          }, 120)
        }}
      />
    </div>
  )
}
