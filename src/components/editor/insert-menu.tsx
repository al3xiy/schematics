"use client"

import { useRef, useState } from "react"
import {
  ArrowLeft,
  ChevronRight,
  Clock,
  Cloud,
  Code,
  Database,
  FileCode,
  Frame,
  Image as ImageIcon,
  LayoutGrid,
  MessageSquare,
  Monitor,
  Network,
  Pencil,
  Search,
  Shapes,
  Smartphone,
  Tablet,
  Workflow,
  X,
} from "lucide-react"
import { toast } from "sonner"

import { Icon } from "@/components/icon"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  CATALOG_CATEGORIES,
  DIAGRAM_CODE_TYPES,
  buildDiagramCodePreset,
  examplesForCategory,
  type CatalogCategoryId,
  type DiagramCodeTypeId,
  type DiagramPreset,
} from "@/lib/diagrams/presets"
import { graphToDsl, parseDsl } from "@/lib/graph/dsl"
import type { AnnotationDevice } from "@/lib/graph/schema"
import { useGraphStore } from "@/stores/graph-store"
import { IconPickerDialog } from "./icon-picker-dialog"
import { SHAPE_OPTIONS, type CanvasTool, type ToolOptions } from "./tools"

export type InsertMenuView = "main" | "shapes" | "devices" | "diagram-code" | "catalog"

interface InsertMenuProps {
  open: boolean
  onClose: () => void
  onOpenChat: () => void
  onPickTool: (tool: CanvasTool, options?: ToolOptions) => void
  onInsertCode: () => void
  onInsertImage: (dataUrl: string, name?: string) => void
  initialView?: InsertMenuView
}

type SubView = InsertMenuView

const DEVICE_OPTIONS: { device: AnnotationDevice; label: string; description: string }[] = [
  { device: "browser", label: "Browser", description: "Desktop browser window" },
  { device: "phone", label: "Phone", description: "Mobile device frame" },
  { device: "tablet", label: "Tablet", description: "Tablet device frame" },
]

const CODE_TYPE_ICONS: Record<DiagramCodeTypeId, typeof Workflow> = {
  flowchart: Workflow,
  "cloud-architecture": Cloud,
  bpmn: LayoutGrid,
  "entity-relationship": Database,
  sequence: Clock,
  freeform: Pencil,
}

const CATEGORY_ICONS: Record<CatalogCategoryId, typeof Database> = {
  "data-models": Database,
  flows: Workflow,
  architecture: Cloud,
  sequence: Clock,
}

export function InsertMenu({
  open,
  onClose,
  onOpenChat,
  onPickTool,
  onInsertCode,
  onInsertImage,
  initialView = "main",
}: InsertMenuProps) {
  const [query, setQuery] = useState("")
  const [subView, setSubView] = useState<SubView>(initialView)
  const [catalogCategory, setCatalogCategory] =
    useState<CatalogCategoryId>("data-models")
  const [iconPickerOpen, setIconPickerOpen] = useState(false)
  const [codeOpen, setCodeOpen] = useState(false)
  const [code, setCode] = useState("")
  const [codeError, setCodeError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  if (!open && !iconPickerOpen && !codeOpen) return null

  const normalised = query.trim().toLowerCase()
  const matches = (text: string) => !normalised || text.toLowerCase().includes(normalised)

  const applyPreset = (preset: DiagramPreset) => {
    const store = useGraphStore.getState()
    store.setGraph(preset.build())
    store.setTitle(preset.title)
    store.setTier(preset.tier)
    store.setSelection(null)
    store.clearHighlight()
    setQuery("")
    setSubView("main")
    onClose()
    toast.success(`Opened ${preset.title}`)
    setTimeout(() => window.dispatchEvent(new CustomEvent("schematics:fit-view")), 120)
  }

  const mainItems = [
    {
      id: "ai-chat",
      title: "AI Chat",
      description: "Open AI Chat sidebar",
      icon: MessageSquare,
      action: () => {
        onOpenChat()
        onClose()
      },
    },
    {
      id: "code",
      title: "Diagram as Code",
      description: "Create diagrams using code",
      icon: Code,
      chevron: true,
      action: () => {
        setQuery("")
        setSubView("diagram-code")
      },
    },
    {
      id: "catalog",
      title: "Diagram Catalog",
      description: "A catalog of +100 diagrams and examples",
      icon: LayoutGrid,
      chevron: true,
      action: () => {
        setQuery("")
        setSubView("catalog")
      },
    },
    {
      id: "shape",
      title: "Shape",
      description: "Explore our various shapes",
      icon: Shapes,
      chevron: true,
      action: () => setSubView("shapes"),
    },
    {
      id: "icon",
      title: "Icon",
      description: "Free Lucide icons available",
      icon: ImageIcon,
      chevron: true,
      action: () => {
        setIconPickerOpen(true)
        onClose()
      },
    },
    {
      id: "device",
      title: "Device Frame",
      description: "Phone, tablet, browser frames",
      icon: Monitor,
      chevron: true,
      action: () => setSubView("devices"),
    },
  ].filter((item) => matches(`${item.title} ${item.description}`))

  const codeTypes = DIAGRAM_CODE_TYPES.filter((item) =>
    matches(`${item.title} ${item.description}`),
  )

  const categoryExamples = examplesForCategory(catalogCategory).filter((item) =>
    matches(`${item.title} ${item.description}`),
  )

  const selectImageFile = (file: File | undefined) => {
    if (!file) return
    if (!file.type.startsWith("image/")) {
      toast.error("Choose an image file.")
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onInsertImage(reader.result, file.name)
        toast.success("Image added")
      }
    }
    reader.onerror = () => toast.error("Couldn't read that image.")
    reader.readAsDataURL(file)
  }

  const applyCode = () => {
    const result = parseDsl(code, useGraphStore.getState().graph)
    if (!result.ok || !result.graph) {
      setCodeError(result.error ?? "Couldn't parse the diagram code.")
      return
    }
    const store = useGraphStore.getState()
    store.setGraph(result.graph)
    store.setSelection(null)
    setCodeOpen(false)
    setCodeError(null)
    toast.success("Applied diagram code")
    setTimeout(() => window.dispatchEvent(new CustomEvent("schematics:fit-view")), 120)
  }

  return (
    <>
      {open ? (
        <div
          data-editor-ui
          className="absolute top-4 left-[72px] z-40 flex max-h-[calc(100%-32px)] w-[360px] flex-col overflow-hidden rounded-2xl border border-rule-strong bg-panel shadow-2xl"
        >
          <div className="flex items-center gap-2 border-b border-rule p-3">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close insert menu"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-rule-strong bg-elevated text-graphite hover:text-ink"
            >
              <Icon icon={X} size={15} />
            </button>
            <div className="relative flex-1">
              <Icon
                icon={Search}
                size={14}
                className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-graphite"
              />
              <Input
                autoFocus
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Insert item"
                aria-label="Search insert menu"
                className="h-9 border-rule bg-elevated pl-8 text-[13px]"
              />
            </div>
          </div>

          {subView === "main" ? (
            <div className="min-h-0 flex-1 overflow-y-auto p-3">
              <p className="mb-2 px-1 text-[12px] font-medium text-graphite">
                All Categories
              </p>
              <div className="flex flex-col gap-1.5">
                {mainItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.action}
                    className="flex items-center gap-3 rounded-xl border border-rule bg-elevated/60 px-3 py-3 text-left transition-colors hover:border-rule-strong hover:bg-elevated"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-rule-strong bg-panel text-ink">
                      <Icon icon={item.icon} size={16} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] leading-5 font-medium text-ink">
                        {item.title}
                      </span>
                      <span className="block truncate text-[11px] leading-4 text-graphite">
                        {item.description}
                      </span>
                    </span>
                    {item.chevron ? (
                      <Icon icon={ChevronRight} size={15} className="text-graphite" />
                    ) : null}
                  </button>
                ))}
                {mainItems.length === 0 ? (
                  <p className="px-1 py-4 text-[12px] text-graphite">
                    No insert items match “{query}”.
                  </p>
                ) : null}
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onPickTool("section")
                    onClose()
                  }}
                  className="flex flex-col items-center gap-2 rounded-xl border border-rule bg-elevated/50 px-2 py-3 text-[11px] text-graphite hover:border-rule-strong hover:text-ink"
                >
                  <Icon icon={Frame} size={20} />
                  Figure
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onInsertCode()
                    onClose()
                  }}
                  className="flex flex-col items-center gap-2 rounded-xl border border-rule bg-elevated/50 px-2 py-3 text-[11px] text-graphite hover:border-rule-strong hover:text-ink"
                >
                  <Icon icon={FileCode} size={20} />
                  Code Block
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex flex-col items-center gap-2 rounded-xl border border-rule bg-elevated/50 px-2 py-3 text-[11px] text-graphite hover:border-rule-strong hover:text-ink"
                >
                  <Icon icon={ImageIcon} size={20} />
                  Image
                </button>
              </div>
            </div>
          ) : null}

          {subView === "diagram-code" ? (
            <div className="min-h-0 flex-1 overflow-y-auto p-3">
              <p className="mb-2 flex items-center gap-1.5 px-1 text-[12px] font-medium text-graphite">
                <button
                  type="button"
                  onClick={() => setSubView("main")}
                  className="inline-flex text-graphite hover:text-ink"
                  aria-label="Back to insert menu"
                >
                  <Icon icon={ArrowLeft} size={13} />
                </button>
                All Categories / Diagram as Code
              </p>
              <div className="flex flex-col gap-1.5">
                {codeTypes.map((item) => {
                  const TypeIcon = CODE_TYPE_ICONS[item.id]
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => applyPreset(buildDiagramCodePreset(item.id))}
                      className="flex items-center gap-3 rounded-xl border border-rule bg-elevated/60 px-3 py-3 text-left transition-colors hover:border-rule-strong hover:bg-elevated"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-rule-strong bg-panel text-ink">
                        <Icon icon={TypeIcon} size={16} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13px] leading-5 font-medium text-ink">
                          {item.title}
                        </span>
                        <span className="block truncate text-[11px] leading-4 text-graphite">
                          {item.description}
                        </span>
                      </span>
                    </button>
                  )
                })}
                {codeTypes.length === 0 ? (
                  <p className="px-1 py-4 text-[12px] text-graphite">
                    No diagram types match “{query}”.
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => {
                  setCode(graphToDsl(useGraphStore.getState().graph))
                  setCodeError(null)
                  setCodeOpen(true)
                  onClose()
                }}
                className="mt-3 w-full rounded-lg border border-rule px-3 py-2 text-[11px] text-graphite hover:border-rule-strong hover:text-ink"
              >
                Open code editor
              </button>
            </div>
          ) : null}

          {subView === "catalog" ? (
            <div className="min-h-0 flex-1 overflow-y-auto p-3">
              <p className="mb-2 flex items-center gap-1.5 px-1 text-[12px] font-medium text-graphite">
                <button
                  type="button"
                  onClick={() => setSubView("main")}
                  className="inline-flex text-graphite hover:text-ink"
                  aria-label="Back to insert menu"
                >
                  <Icon icon={ArrowLeft} size={13} />
                </button>
                All Categories / Diagram Catalog
              </p>
              <div className="flex flex-col gap-1.5">
                {CATALOG_CATEGORIES.map((category) => {
                  const CategoryIcon = CATEGORY_ICONS[category.id]
                  const active = catalogCategory === category.id
                  return (
                    <button
                      key={category.id}
                      type="button"
                      onClick={() => setCatalogCategory(category.id)}
                      className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors ${
                        active
                          ? "border-node-blue bg-elevated"
                          : "border-rule bg-elevated/60 hover:border-rule-strong hover:bg-elevated"
                      }`}
                    >
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-rule-strong bg-panel text-ink">
                        <Icon icon={CategoryIcon} size={14} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[12px] leading-4 font-medium text-ink">
                          {category.title}
                        </span>
                        <span className="block truncate text-[10px] leading-4 text-graphite">
                          {category.description}
                        </span>
                      </span>
                      <Icon icon={ChevronRight} size={14} className="text-graphite" />
                    </button>
                  )
                })}
              </div>

              <div className="mt-3 border-t border-rule pt-2">
                {categoryExamples.map((example) => (
                  <button
                    key={example.id}
                    type="button"
                    onClick={() => applyPreset(example)}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left text-[12px] text-graphite transition-colors hover:bg-elevated hover:text-ink"
                  >
                    <Network size={14} className="shrink-0 text-graphite" />
                    <span className="truncate">{example.title}</span>
                  </button>
                ))}
                {categoryExamples.length === 0 ? (
                  <p className="px-2 py-3 text-[11px] text-graphite">
                    No examples match “{query}”.
                  </p>
                ) : null}
              </div>
            </div>
          ) : null}

          {subView === "shapes" ? (
            <div className="min-h-0 flex-1 overflow-y-auto p-3">
              <button
                type="button"
                onClick={() => setSubView("main")}
                className="mb-2 flex items-center gap-1.5 px-1 text-[12px] text-graphite hover:text-ink"
              >
                <Icon icon={ArrowLeft} size={14} /> Shapes
              </button>
              <div className="grid grid-cols-2 gap-2">
                {SHAPE_OPTIONS.map((shape) => (
                  <button
                    key={shape.kind}
                    type="button"
                    onClick={() => {
                      onPickTool(shape.kind)
                      onClose()
                    }}
                    className="flex items-center gap-2 rounded-lg border border-rule bg-elevated px-3 py-2.5 text-left text-[12px] text-ink hover:border-node-blue"
                  >
                    <Shapes size={15} className="text-graphite" />
                    {shape.label}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {subView === "devices" ? (
            <div className="min-h-0 flex-1 overflow-y-auto p-3">
              <button
                type="button"
                onClick={() => setSubView("main")}
                className="mb-2 flex items-center gap-1.5 px-1 text-[12px] text-graphite hover:text-ink"
              >
                <Icon icon={ArrowLeft} size={14} /> Device frames
              </button>
              <div className="flex flex-col gap-2">
                {DEVICE_OPTIONS.map((option) => (
                  <button
                    key={option.device}
                    type="button"
                    onClick={() => {
                      onPickTool("device", { device: option.device })
                      onClose()
                    }}
                    className="flex items-center gap-3 rounded-lg border border-rule bg-elevated px-3 py-2.5 text-left text-ink hover:border-node-blue"
                  >
                    {option.device === "browser" ? (
                      <Monitor size={17} />
                    ) : option.device === "phone" ? (
                      <Smartphone size={17} />
                    ) : (
                      <Tablet size={17} />
                    )}
                    <span>
                      <span className="block text-[12px]">{option.label}</span>
                      <span className="block text-[10px] text-graphite">
                        {option.description}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <div className="flex items-center justify-between border-t border-rule px-4 py-2 text-[10px] text-graphite">
            <span>
              {subView === "diagram-code"
                ? "Diagram as Code"
                : subView === "catalog"
                  ? "Diagram Catalog"
                  : "Insert menu"}
            </span>
            <span>↑↓ navigate · enter to insert</span>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(event) => {
              selectImageFile(event.target.files?.[0])
              event.target.value = ""
            }}
          />
        </div>
      ) : null}

      <IconPickerDialog
        open={iconPickerOpen}
        onOpenChange={setIconPickerOpen}
        onSelect={(icon) => onPickTool("icon", { icon })}
      />

      <Dialog open={codeOpen} onOpenChange={setCodeOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Diagram as Code</DialogTitle>
            <DialogDescription>
              Edit the architecture as code. Use groups, nodes and connections; apply to
              redraw the canvas.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            value={code}
            onChange={(event) => setCode(event.target.value)}
            className="min-h-[340px] border-rule bg-elevated text-[12px] leading-5"
            style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" }}
            aria-label="Diagram code"
          />
          {codeError ? <p className="text-[12px] text-alert">{codeError}</p> : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setCodeOpen(false)}>
              Cancel
            </Button>
            <Button onClick={applyCode}>Apply code</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
