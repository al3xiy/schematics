"use client"

import dynamic from "next/dynamic"
import { useRouter } from "next/navigation"
import { useCallback, useEffect, useRef, useState } from "react"
import { PanelRightOpen } from "lucide-react"
import { toast } from "sonner"

import { Icon } from "@/components/icon"

import { importDesignChats } from "@/app/actions/chats"
import {
  createDesign,
  deleteDesign,
  togglePublic,
  updateDesign,
} from "@/app/actions/designs"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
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
import { emptyGraph, type Graph as GraphType, type ScaleTier as Tier } from "@/lib/graph/schema"
import { ACTIVE_STYLE_KEY, type CustomStyleData } from "@/lib/styles/defaults"
import { useGraphStore } from "@/stores/graph-store"
import { DocumentPane } from "./document-pane"
import { RightPanel, type RightTab } from "./right-panel"
import { SignInDialog } from "./sign-in-dialog"
import { TopBar, type ViewMode } from "./top-bar"

const EditorCanvas = dynamic(
  () => import("./canvas").then((module) => module.EditorCanvas),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full items-center justify-center bg-canvas">
        <Skeleton className="h-full w-full rounded-none" />
      </div>
    ),
  },
)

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
}

async function migrateLocalChats(designId: string) {
  if (typeof window === "undefined") return
  try {
    const raw = window.localStorage.getItem("schematics:chats:new")
    if (!raw) return
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return
    const chats = parsed
      .map((thread) => {
        if (!thread || typeof thread !== "object") return null
        const value = thread as {
          title?: unknown
          messages?: Array<{
            role?: unknown
            content?: unknown
            detail?: unknown
            kind?: unknown
          }>
        }
        const messages = Array.isArray(value.messages)
          ? value.messages
              .filter(
                (message) =>
                  message &&
                  (message.role === "user" || message.role === "assistant") &&
                  typeof message.content === "string" &&
                  message.content.trim().length > 0,
              )
              .map((message) => ({
                role: message.role as "user" | "assistant",
                content: String(message.content).slice(0, 20_000),
                ...(typeof message.detail === "string" && message.detail
                  ? { detail: message.detail.slice(0, 4000) }
                  : {}),
                ...(message.kind === "created" ||
                message.kind === "updated" ||
                message.kind === "error"
                  ? { kind: message.kind as "created" | "updated" | "error" }
                  : {}),
              }))
          : []
        if (messages.length === 0) return null
        const title =
          typeof value.title === "string" && value.title.trim()
            ? value.title.trim().slice(0, 80)
            : "New chat"
        return { title, messages }
      })
      .filter((chat): chat is NonNullable<typeof chat> => chat !== null)
    if (chats.length === 0) return
    const result = await importDesignChats({ designId, chats })
    if (result.ok) window.localStorage.removeItem("schematics:chats:new")
  } catch {
    // Migration is best-effort; the design still saves.
  }
}

function CanvasSkeleton() {
  return (
    <div className="flex h-svh w-full flex-col bg-canvas">
      <div className="flex h-14 items-center justify-between border-b border-rule bg-panel px-4">
        <Skeleton className="h-5 w-32 rounded-md" />
        <Skeleton className="h-8 w-24 rounded-md" />
      </div>
      <div className="flex flex-1">
        <Skeleton className="m-4 h-full flex-1 rounded-xl" />
        <div className="hidden w-[400px] border-l border-rule bg-panel p-4 md:block">
          <Skeleton className="mb-4 h-8 w-full rounded-md" />
          <Skeleton className="h-32 w-full rounded-lg" />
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
  isAuthenticated,
  initialIsPublic = false,
  viewer = false,
}: EditorShellProps) {
  const router = useRouter()
  const compact = useMediaQuery("(max-width: 1023px)")
  const [ready, setReady] = useState(false)
  const [isPublic, setIsPublic] = useState(initialIsPublic)
  const [activeTab, setActiveTab] = useState<RightTab>("chat")
  const [viewMode, setViewMode] = useState<ViewMode>("canvas")
  const [chatOpen, setChatOpen] = useState(true)
  const [authPrompt, setAuthPrompt] = useState<"save" | "ai" | null>(null)
  const [panelSheet, setPanelSheet] = useState(false)
  const [savingExplicit, setSavingExplicit] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)

  const initialized = useRef(false)
  const autosaveCount = useRef(0)
  const changeVersion = useRef(0)
  const busy = useRef(false)
  const saveHandlerRef = useRef<() => void>(() => {})

  const graph = useGraphStore((state) => state.graph)
  const title = useGraphStore((state) => state.title)
  const tier = useGraphStore((state) => state.scaleTier)
  const dirty = useGraphStore((state) => state.dirty)

  useEffect(() => {
    if (initialized.current) return
    initialized.current = true

    useGraphStore.getState().init({
      graph: initialGraph,
      title: initialTitle,
      scaleTier: initialTier,
    })
    if (typeof window !== "undefined") {
      try {
        window.localStorage.removeItem("schematics:draft")
      } catch {
        // Storage can be disabled; ignore.
      }
    }
    setReady(true)
  }, [initialGraph, initialTitle, initialTier])

  useEffect(() => {
    if (!ready) return
    changeVersion.current += 1
  }, [graph, title, tier, ready])

  // Apply the active custom style to the editor chrome/canvas variables.
  useEffect(() => {
    const appliedKeys: string[] = []

    const clear = () => {
      for (const key of appliedKeys.splice(0)) {
        document.documentElement.style.removeProperty(key)
      }
    }

    const apply = () => {
      clear()
      let style: CustomStyleData | null = null
      try {
        const raw = window.localStorage.getItem(ACTIVE_STYLE_KEY)
        if (!raw) return
        style = JSON.parse(raw) as CustomStyleData
      } catch {
        return
      }
      if (!style?.palette || !style.defaults || !style.typography) return
      const root = document.documentElement
      const variables: Record<string, string> = {
        "--canvas": style.palette.background,
        "--sheet": style.palette.surface,
        "--panel": style.palette.surface,
        "--elevated": style.palette.surface,
        "--ink": style.palette.ink,
        "--draft": style.palette.accent,
        "--node-radius": `${style.defaults.nodeRadius}px`,
        "--node-stroke": `${style.defaults.strokeWidth}px`,
        "--edge-color": style.palette.edge,
        "--node-shadow":
          style.defaults.styleMode === "shadow"
            ? "0 10px 24px rgba(0, 0, 0, 0.4)"
            : style.defaults.styleMode === "outline"
              ? `0 0 0 2px ${style.palette.accent}55`
              : "0 1px 2px rgba(0, 0, 0, 0.28)",
        "--editor-font": style.typography.fontFamily,
      }
      for (const [key, value] of Object.entries(variables)) {
        root.style.setProperty(key, value)
        appliedKeys.push(key)
      }
    }

    apply()
    window.addEventListener("schematics:style-changed", apply)
    window.addEventListener("storage", apply)
    return () => {
      window.removeEventListener("schematics:style-changed", apply)
      window.removeEventListener("storage", apply)
      clear()
    }
  }, [])

  const registerAdd = useCallback(() => {}, [])

  const handleDeleteFile = async () => {
    if (!designId) {
      useGraphStore.getState().init({
        graph: emptyGraph(),
        title: "Untitled File",
        scaleTier: "prototype",
      })
      try {
        window.localStorage.removeItem("schematics:chats:new")
      } catch {
        // ignore storage access failures
      }
      setDeleteOpen(false)
      toast.success("File deleted")
      router.replace("/design/new")
      return
    }
    const result = await deleteDesign({ designId })
    if (!result.ok) {
      toast.error(result.error)
      return
    }
    setDeleteOpen(false)
    toast.success("Deleted")
    router.push("/dashboard")
    router.refresh()
  }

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

  const handleCopyLink = async () => {
    if (typeof window === "undefined") return
    const baseUrl = (
      process.env.NEXT_PUBLIC_APP_URL || window.location.origin
    ).replace(/\/$/, "")
    const copy = async (url: string) => {
      try {
        await navigator.clipboard.writeText(url)
        toast.success("Link copied")
      } catch {
        toast.error("Couldn't copy the link.")
      }
    }

    if (!designId) {
      if (!isAuthenticated) {
        setAuthPrompt("save")
        return
      }
      const state = useGraphStore.getState()
      const created = await createDesign({
        title: state.title || "Untitled File",
        scaleTier: state.scaleTier,
        graph: state.graph,
      })
      if (!created.ok) {
        toast.error(created.error)
        return
      }
      const shared = await togglePublic({ designId: created.data.id, isPublic: true })
      if (!shared.ok) {
        toast.error(shared.error)
        return
      }
      state.markSaved()
      await migrateLocalChats(created.data.id)
      setIsPublic(true)
      router.replace(`/design/${created.data.id}`)
      void copy(`${baseUrl}/d/${created.data.id}`)
      return
    }

    if (!isPublic) {
      const shared = await togglePublic({ designId, isPublic: true })
      if (!shared.ok) {
        toast.error(shared.error)
        return
      }
      setIsPublic(true)
    }
    await copy(`${baseUrl}/d/${designId}`)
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
        await migrateLocalChats(result.data.id)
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
    readOnly: viewer || compact,
    compact,
  }

  const openChat = () => {
    setChatOpen(true)
    setActiveTab("chat")
  }

  const mainView = (
    <div className="h-full min-h-0 bg-canvas">
      {viewMode === "document" ? (
        <DocumentPane readOnly={compact} />
      ) : viewMode === "both" ? (
        <div className="grid h-full min-h-0 grid-cols-1 divide-y divide-rule xl:grid-cols-2 xl:divide-x xl:divide-y-0">
          <EditorCanvas
            {...canvasProps}
            onRegisterAdd={registerAdd}
            onOpenChat={openChat}
            onCopyLink={handleCopyLink}
            onExplainNode={(id) => {
              useGraphStore.getState().setSelection({ type: "node", id })
              setChatOpen(true)
              setActiveTab("tradeoffs")
            }}
          />
          <DocumentPane readOnly={compact} />
        </div>
      ) : (
        <EditorCanvas
          {...canvasProps}
          onRegisterAdd={registerAdd}
          onOpenChat={openChat}
          onCopyLink={handleCopyLink}
          onExplainNode={(id) => {
            useGraphStore.getState().setSelection({ type: "node", id })
            setChatOpen(true)
            setActiveTab("tradeoffs")
          }}
        />
      )}
    </div>
  )

  if (viewer) {
    return (
      <div className="editor-shell-root flex h-svh flex-col overflow-hidden bg-canvas">
        <TopBar
          viewer
          compact={compact}
          isAuthenticated={isAuthenticated}
          designId={designId}
          isPublic={isPublic}
          saving={false}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          chatOpen={false}
          onToggleChat={() => {}}
          onSave={() => {}}
          onTogglePublic={handleTogglePublic}
          onExport={handleExport}
        />
        <div className="min-h-0 flex-1">
          {compact ? (
            <>
              <div className="flex items-center justify-between gap-3 border-b border-rule px-4 py-2">
                <span className="text-[12px] text-graphite">
                  Editing works best on a larger screen.
                </span>
                <Button variant="outline" size="sm" onClick={() => setPanelSheet(true)}>
                  Review
                </Button>
              </div>
              <div className="h-[calc(100%-45px)]">
                <EditorCanvas
                  {...canvasProps}
                  onRegisterAdd={registerAdd}
                  onCopyLink={handleCopyLink}
                />
              </div>
              <Sheet open={panelSheet} onOpenChange={setPanelSheet}>
                <SheetContent side="right" className="w-[360px] max-w-[92vw] p-0">
                  <SheetHeader className="sr-only">
                    <SheetTitle>Review</SheetTitle>
                    <SheetDescription>Read-only review and properties.</SheetDescription>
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
                {mainView}
              </ResizablePanel>
              <ResizableHandle withHandle />
              <ResizablePanel defaultSize={360} minSize={280} maxSize={440}>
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

  return (
    <div className="editor-shell-root flex h-svh flex-col overflow-hidden bg-canvas">
      <TopBar
        compact={compact}
        isAuthenticated={isAuthenticated}
        designId={designId}
        isPublic={isPublic}
        saving={savingExplicit}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        chatOpen={chatOpen}
        onToggleChat={() => setChatOpen((open) => !open)}
        onSave={handleSave}
        onTogglePublic={handleTogglePublic}
        onExport={handleExport}
        onDeleteFile={() => setDeleteOpen(true)}
      />

      {compact ? (
        <div className="flex items-center justify-between gap-3 border-b border-rule px-4 py-2">
          <span className="text-[12px] text-graphite">
            Editing works best on a larger screen.
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setActiveTab("chat")
                setPanelSheet(true)
              }}
            >
              AI Chat
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setActiveTab("review")
                setPanelSheet(true)
              }}
            >
              Review
            </Button>
          </div>
        </div>
      ) : null}

      <div className="relative min-h-0 flex-1">
        {compact ? (
          mainView
        ) : chatOpen ? (
          <ResizablePanelGroup orientation="horizontal">
            <ResizablePanel defaultSize="72" minSize={420}>
              {mainView}
            </ResizablePanel>
            <ResizableHandle withHandle />
            <ResizablePanel defaultSize={400} minSize={320} maxSize={480}>
              <RightPanel
                activeTab={activeTab}
                onTabChange={setActiveTab}
                isAuthenticated={isAuthenticated}
                designId={designId}
                onRequireAuth={() => setAuthPrompt("ai")}
                readOnly={compact}
                onCollapse={() => setChatOpen(false)}
              />
            </ResizablePanel>
          </ResizablePanelGroup>
        ) : (
          mainView
        )}
        {!compact && !chatOpen ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setChatOpen(true)}
            className="absolute top-3 right-3 z-30 h-8 gap-2 rounded-lg bg-panel/95 shadow-lg backdrop-blur"
            aria-label="Show right panel"
          >
            <Icon icon={PanelRightOpen} size={14} />
            Show panel
          </Button>
        ) : null}
      </div>

      <Sheet open={panelSheet} onOpenChange={setPanelSheet}>
        <SheetContent side="right" className="w-[380px] max-w-[92vw] p-0">
          <SheetHeader className="sr-only">
            <SheetTitle>Panel</SheetTitle>
            <SheetDescription>AI chat, properties and review.</SheetDescription>
          </SheetHeader>
          <RightPanel
            activeTab={activeTab}
            onTabChange={setActiveTab}
            isAuthenticated={isAuthenticated}
            designId={designId}
            onRequireAuth={() => setAuthPrompt("ai")}
            readOnly={compact}
          />
        </SheetContent>
      </Sheet>

      <SignInDialog
        open={authPrompt !== null}
        onOpenChange={(open) => !open && setAuthPrompt(null)}
        reason={authPrompt ?? "ai"}
      />

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this file?</AlertDialogTitle>
            <AlertDialogDescription>
              {designId
                ? `“${title}” and its saved revisions are removed permanently. The public link stops working.`
                : "This removes everything on the current canvas and starts a new empty file."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault()
                void handleDeleteFile()
              }}
              className="bg-alert text-white hover:bg-alert/90"
            >
              Delete file
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
