"use client"

import Link from "next/link"
import { useLayoutEffect, useRef } from "react"
import { Download, MessageSquare, PanelRightClose } from "lucide-react"

import { Icon } from "@/components/icon"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import {
  SCALE_TIER_LABELS,
  type ScaleTier,
} from "@/lib/graph/schema"
import { useGraphStore } from "@/stores/graph-store"
import { SharePopover } from "./share-popover"

export type ViewMode = "canvas" | "document" | "both"

interface TopBarProps {
  viewer?: boolean
  compact?: boolean
  isAuthenticated: boolean
  designId?: string
  isPublic: boolean
  saving: boolean
  viewMode: ViewMode
  onViewModeChange: (mode: ViewMode) => void
  chatOpen: boolean
  onToggleChat: () => void
  onSave: () => void
  onTogglePublic: (next: boolean) => Promise<boolean>
  onExport: () => void
}

const VIEW_MODES: { value: ViewMode; label: string }[] = [
  { value: "document", label: "Document" },
  { value: "both", label: "Both" },
  { value: "canvas", label: "Canvas" },
]

export function TopBar({
  viewer = false,
  compact = false,
  isAuthenticated,
  designId,
  isPublic,
  saving,
  viewMode,
  onViewModeChange,
  chatOpen,
  onToggleChat,
  onSave,
  onTogglePublic,
  onExport,
}: TopBarProps) {
  const title = useGraphStore((state) => state.title)
  const setTitle = useGraphStore((state) => state.setTitle)
  const tier = useGraphStore((state) => state.scaleTier)
  const setTier = useGraphStore((state) => state.setTier)
  const titleRef = useRef<HTMLInputElement>(null)
  const lastTitleWidth = useRef(0)

  useLayoutEffect(() => {
    if (!titleRef.current) return
    const width = Math.min(340, Math.max(120, title.length * 8 + 24))
    if (width !== lastTitleWidth.current) {
      titleRef.current.style.width = `${width}px`
      lastTitleWidth.current = width
    }
  }, [title])

  return (
    <header className="relative flex h-14 shrink-0 items-center justify-between gap-3 border-b border-rule bg-panel px-3">
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <Link
          href="/"
          aria-label="Schematics home"
          className="flex shrink-0 items-center gap-2"
        >
          <span className="grid h-6 w-6 grid-cols-2 gap-0.5 overflow-hidden rounded-[5px] p-0.5">
            <span className="rounded-[1px] bg-node-blue" />
            <span className="rounded-[1px] bg-node-red" />
            <span className="rounded-[1px] bg-node-green" />
            <span className="rounded-[1px] bg-node-yellow" />
          </span>
          <span className="hidden text-[15px] leading-5 font-medium tracking-tight text-ink sm:inline">
            Schematics
          </span>
        </Link>
        <span className="h-5 w-px bg-rule" aria-hidden="true" />
        {viewer || compact ? (
          <h1 className="min-w-0 truncate text-[14px] leading-5 font-medium text-ink">
            {title}
          </h1>
        ) : (
          <Input
            ref={titleRef}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            aria-label="Design title"
            className="h-8 max-w-[340px] border-transparent bg-transparent px-2 text-[14px] font-medium shadow-none focus-visible:border-rule-strong"
            maxLength={120}
          />
        )}
        {viewer || compact ? (
          <Badge variant="outline" className="hidden md:inline-flex">
            {SCALE_TIER_LABELS[tier]}
          </Badge>
        ) : (
          <Select value={tier} onValueChange={(value) => setTier(value as ScaleTier)}>
            <SelectTrigger
              size="sm"
              aria-label="Scale tier"
              className="hidden h-7 w-28 border-rule bg-transparent text-[11px] lg:flex"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(SCALE_TIER_LABELS).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      {!viewer && !compact ? (
        <div
          className="absolute left-1/2 flex -translate-x-1/2 items-center rounded-lg border border-rule-strong bg-elevated p-0.5"
          role="tablist"
          aria-label="View mode"
        >
          {VIEW_MODES.map((mode) => (
            <button
              key={mode.value}
              type="button"
              role="tab"
              aria-selected={viewMode === mode.value}
              onClick={() => onViewModeChange(mode.value)}
              className={`rounded-md px-3 py-1.5 text-[12px] leading-4 transition-colors ${
                viewMode === mode.value
                  ? "bg-panel-hover text-ink shadow-sm"
                  : "text-graphite hover:text-ink"
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>
      ) : null}

      <div className="flex shrink-0 items-center gap-1.5">
        {viewer ? (
          <>
            <Button asChild variant="ghost" size="sm">
              <Link href="/design/new">Open the board</Link>
            </Button>
            <Button variant="outline" size="sm" onClick={onExport} disabled={!designId}>
              Export PDF
            </Button>
          </>
        ) : compact ? (
          designId ? (
            <Button variant="outline" size="sm" onClick={onExport}>
              Export PDF
            </Button>
          ) : null
        ) : (
          <>
            <Button size="sm" onClick={onSave} disabled={saving} className="h-8 px-3">
              {saving ? "Saving" : "Save"}
            </Button>
            <SharePopover
              designId={designId}
              isPublic={isPublic}
              onToggle={onTogglePublic}
              disabled={!isAuthenticated || !designId}
            />
            {designId ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={onExport}
                    aria-label="Export PDF"
                    className="rounded-lg"
                  >
                    <Icon icon={Download} />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Export PDF</TooltipContent>
              </Tooltip>
            ) : null}
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant={chatOpen ? "secondary" : "ghost"}
                  size="icon-sm"
                  aria-label={chatOpen ? "Hide AI chat" : "Show AI chat"}
                  onClick={onToggleChat}
                  className="rounded-lg"
                >
                  <Icon icon={chatOpen ? PanelRightClose : MessageSquare} />
                </Button>
              </TooltipTrigger>
              <TooltipContent>{chatOpen ? "Hide AI chat" : "Show AI chat"}</TooltipContent>
            </Tooltip>
          </>
        )}
      </div>
    </header>
  )
}
