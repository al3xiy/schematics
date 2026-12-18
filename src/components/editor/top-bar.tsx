"use client"

import Link from "next/link"
import { useEffect, useRef, useState } from "react"
import {
  ChevronDown,
  Download,
  MessageSquare,
  PanelRightClose,
  Pencil,
  Trash2,
} from "lucide-react"

import { Icon } from "@/components/icon"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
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
  onDeleteFile?: () => void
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
  onDeleteFile,
}: TopBarProps) {
  const title = useGraphStore((state) => state.title)
  const setTitle = useGraphStore((state) => state.setTitle)
  const [renaming, setRenaming] = useState(false)
  const titleRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!renaming) return
    titleRef.current?.focus()
    titleRef.current?.select()
  }, [renaming])

  return (
    <header className="relative flex h-14 shrink-0 items-center justify-between gap-3 border-b border-rule bg-panel px-3">
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <Link
          href="/dashboard"
          aria-label="Schematics dashboard"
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
        {viewer ? (
          <h1 className="min-w-0 truncate text-[14px] leading-5 font-medium text-ink">
            {title}
          </h1>
        ) : renaming ? (
          <Input
            ref={titleRef}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            onBlur={() => setRenaming(false)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === "Escape") {
                setRenaming(false)
              }
            }}
            aria-label="File name"
            className="h-8 max-w-[340px] border-rule-strong bg-transparent px-2 text-[14px] font-medium shadow-none"
            maxLength={120}
          />
        ) : (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label="File menu"
                className="flex min-w-0 max-w-[360px] items-center gap-1.5 rounded-md px-2 py-1.5 text-[14px] leading-5 font-medium text-ink transition-colors hover:bg-elevated"
              >
                <span className="truncate">{title}</span>
                <Icon icon={ChevronDown} size={13} className="shrink-0 text-graphite" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-52">
              <DropdownMenuItem onSelect={() => setRenaming(true)}>
                <Icon icon={Pencil} size={14} />
                Rename file
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                onSelect={() => onDeleteFile?.()}
              >
                <Icon icon={Trash2} size={14} />
                Delete file
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      {!compact ? (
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
