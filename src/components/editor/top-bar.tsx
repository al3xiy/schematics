"use client"

import Link from "next/link"
import { useLayoutEffect, useRef } from "react"
import { LayoutGrid, Redo2, Undo2 } from "lucide-react"

import { Icon } from "@/components/icon"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Kbd } from "@/components/ui/kbd"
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

interface TopBarProps {
  viewer?: boolean
  compact?: boolean
  isAuthenticated: boolean
  designId?: string
  isPublic: boolean
  saving: boolean
  onSave: () => void
  onTogglePublic: (next: boolean) => Promise<boolean>
  onExport: () => void
  onGenerate: () => void
}

export function TopBar({
  viewer = false,
  compact = false,
  isAuthenticated,
  designId,
  isPublic,
  saving,
  onSave,
  onTogglePublic,
  onExport,
  onGenerate,
}: TopBarProps) {
  const title = useGraphStore((state) => state.title)
  const setTitle = useGraphStore((state) => state.setTitle)
  const tier = useGraphStore((state) => state.scaleTier)
  const setTier = useGraphStore((state) => state.setTier)
  const past = useGraphStore((state) => state.past)
  const future = useGraphStore((state) => state.future)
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
    <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-rule bg-sheet px-4">
      <div className="flex min-w-0 flex-1 items-center gap-4">
        <Link
          href="/"
          className="shrink-0 text-[17px] leading-6 font-normal tracking-[0.01em] text-ink"
        >
          Schematics
        </Link>
        <span className="h-5 w-px bg-rule" aria-hidden="true" />
        {viewer || compact ? (
          <h1 className="min-w-0 truncate text-[15px] leading-5 font-normal text-ink">
            {title}
          </h1>
        ) : (
          <Input
            ref={titleRef}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            aria-label="Design title"
            className="h-8 border-transparent bg-transparent px-2 text-[15px] shadow-none focus-visible:border-rule-strong"
            maxLength={120}
          />
        )}
        {viewer || compact ? (
          <Badge variant="outline">{SCALE_TIER_LABELS[tier]}</Badge>
        ) : (
          <Select value={tier} onValueChange={(value) => setTier(value as ScaleTier)}>
            <SelectTrigger size="sm" className="w-32">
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

      <div className="flex shrink-0 items-center gap-2">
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
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Undo"
                  disabled={past.length === 0}
                  onClick={() => useGraphStore.getState().undo()}
                >
                  <Icon icon={Undo2} />
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                Undo <Kbd>⌘Z</Kbd>
              </TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Redo"
                  disabled={future.length === 0}
                  onClick={() => useGraphStore.getState().redo()}
                >
                  <Icon icon={Redo2} />
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                Redo <Kbd>⇧⌘Z</Kbd>
              </TooltipContent>
            </Tooltip>
            <span className="mx-1 h-5 w-px bg-rule" aria-hidden="true" />
            <Button size="sm" onClick={onSave} disabled={saving}>
              {saving ? "Saving" : "Save"}
            </Button>
            <SharePopover
              designId={designId}
              isPublic={isPublic}
              onToggle={onTogglePublic}
              disabled={!isAuthenticated || !designId}
            />
            {designId ? (
              <Button variant="outline" size="sm" onClick={onExport}>
                Export PDF
              </Button>
            ) : null}
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Auto-layout"
                  onClick={() =>
                    window.dispatchEvent(new CustomEvent("schematics:auto-layout"))
                  }
                >
                  <Icon icon={LayoutGrid} />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Auto-layout</TooltipContent>
            </Tooltip>
            <Button size="sm" variant="outline" onClick={onGenerate}>
              Generate
            </Button>
          </>
        )}
      </div>
    </header>
  )
}
