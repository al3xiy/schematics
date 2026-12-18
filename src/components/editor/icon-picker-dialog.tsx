"use client"

import { useMemo, useState } from "react"
import { DynamicIcon, iconNames, type IconName } from "lucide-react/dynamic"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"

const CURATED_ICONS = [
  "server",
  "database",
  "cloud",
  "cpu",
  "globe",
  "search",
  "send",
  "inbox",
  "clock",
  "shield",
  "key-round",
  "lock",
  "user",
  "users",
  "code",
  "terminal",
  "file-text",
  "folder",
  "layers",
  "boxes",
  "network",
  "activity",
  "settings",
  "mail",
  "message-square",
  "smartphone",
  "tablet",
  "monitor",
  "laptop",
  "hard-drive",
  "memory-stick",
  "list-ordered",
  "workflow",
  "git-branch",
  "github",
  "gitlab",
  "slack",
  "figma",
  "trello",
  "chart-line",
  "chart-bar",
  "bot",
  "brain",
  "sparkles",
  "zap",
  "rocket",
  "lightbulb",
  "wrench",
  "cog",
  "package",
  "shopping-cart",
  "credit-card",
  "wallet",
  "building",
  "map-pin",
  "compass",
  "map",
  "camera",
  "image",
  "video",
  "music",
  "headphones",
  "mic",
  "phone",
  "wifi",
  "bluetooth",
  "battery",
  "plug",
  "printer",
  "scan",
  "qr-code",
  "fingerprint",
  "eye",
  "bell",
  "calendar",
  "timer",
  "hourglass",
  "link",
  "share",
  "download",
  "upload",
  "refresh-cw",
  "repeat",
  "shuffle",
  "filter",
  "sliders-horizontal",
  "toggle-left",
  "check",
  "circle-alert",
  "triangle-alert",
  "info",
  "help-circle",
  "star",
  "heart",
  "bookmark",
  "flag",
  "tag",
  "bookmark-check",
  "notebook",
  "book-open",
  "library",
  "graduation-cap",
  "briefcase",
  "award",
  "trophy",
  "target",
  "crosshair",
  "puzzle",
  "blocks",
  "component",
  "container",
  "webhook",
  "radio",
  "satellite",
  "router",
  "switch",
  "cable",
  "plug-zap",
  "factory",
  "warehouse",
  "store",
  "truck",
  "plane",
  "ship",
  "train-front",
  "car",
  "bike",
  "home",
  "tent",
  "tree-pine",
  "leaf",
  "sun",
  "moon",
  "cloud-rain",
  "wind",
  "flame",
  "droplet",
  "atom",
  "dna",
  "microscope",
  "flask-conical",
  "test-tube",
  "pill",
  "stethoscope",
  "heart-pulse",
]

const AVAILABLE = new Set<string>(iconNames)
const CURATED = CURATED_ICONS.filter((name) => AVAILABLE.has(name))

interface IconPickerDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSelect: (icon: string) => void
}

export function IconPickerDialog({ open, onOpenChange, onSelect }: IconPickerDialogProps) {
  const [query, setQuery] = useState("")

  const results = useMemo(() => {
    const normalised = query.trim().toLowerCase()
    if (!normalised) return CURATED
    return iconNames
      .filter((name) => name.includes(normalised))
      .slice(0, 160)
  }, [query])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Choose an icon</DialogTitle>
          <DialogDescription>
            Free Lucide icon set — {iconNames.length}+ open-source icons, no attribution
            required.
          </DialogDescription>
        </DialogHeader>
        <Input
          autoFocus
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search icons…"
          aria-label="Search icons"
        />
        <div className="grid max-h-[420px] grid-cols-6 gap-2 overflow-y-auto pr-1 sm:grid-cols-8">
          {results.map((name) => (
            <button
              key={name}
              type="button"
              title={name}
              aria-label={name}
              onClick={() => {
                onSelect(name)
                onOpenChange(false)
              }}
              className="flex aspect-square flex-col items-center justify-center gap-1 rounded-lg border border-transparent bg-elevated p-1.5 text-graphite transition-colors hover:border-node-blue hover:text-ink"
            >
              <DynamicIcon name={name as IconName} size={20} strokeWidth={1.25} />
              <span className="hidden w-full truncate text-center text-[9px] leading-3 sm:block">
                {name}
              </span>
            </button>
          ))}
          {results.length === 0 ? (
            <p className="col-span-full py-8 text-center text-[13px] text-graphite">
              No icons match “{query}”.
            </p>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  )
}
