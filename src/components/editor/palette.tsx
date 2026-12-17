"use client"

import { useMemo, useState } from "react"
import { Search } from "lucide-react"

import { Icon } from "@/components/icon"
import { Input } from "@/components/ui/input"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { CATALOG, CATEGORY_ORDER, type NodeCategory } from "@/lib/graph/catalog"
import type { NodeKind } from "@/lib/graph/schema"

interface PaletteProps {
  onAdd: (kind: NodeKind) => void
  disabled?: boolean
}

const byCategory = (category: NodeCategory) =>
  Object.values(CATALOG).filter((entry) => entry.category === category)

export function Palette({ onAdd, disabled = false }: PaletteProps) {
  const [query, setQuery] = useState("")

  const categories = useMemo(() => {
    const normalised = query.trim().toLowerCase()
    if (!normalised) {
      return CATEGORY_ORDER.map((category) => ({
        category,
        entries: byCategory(category),
      }))
    }
    return CATEGORY_ORDER.map((category) => ({
      category,
      entries: byCategory(category).filter(
        (entry) =>
          entry.label.toLowerCase().includes(normalised) ||
          entry.kind.includes(normalised) ||
          entry.description.toLowerCase().includes(normalised),
      ),
    })).filter((group) => group.entries.length > 0)
  }, [query])

  return (
    <div className="flex h-full flex-col bg-panel">
      <div className="border-b border-rule p-4">
        <div className="relative">
          <Icon
            icon={Search}
            className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-graphite"
          />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search components"
            aria-label="Search components"
            className="pl-8"
          />
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {categories.length === 0 ? (
          <p className="p-4 text-[13px] leading-5 text-graphite">
            No components match “{query}”.
          </p>
        ) : (
          categories.map((group) => (
            <section key={group.category} className="border-b border-rule py-2">
              <h2 className="px-4 py-1.5 text-[12px] leading-4 font-normal text-graphite">
                {group.category}
              </h2>
              <ul>
                {group.entries.map((entry) => (
                  <li key={entry.kind}>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <button
                          type="button"
                          draggable={!disabled}
                          disabled={disabled}
                          onDragStart={(event) => {
                            event.dataTransfer.setData(
                              "application/schematics-kind",
                              entry.kind,
                            )
                            event.dataTransfer.effectAllowed = "copy"
                          }}
                          onClick={() => onAdd(entry.kind)}
                          className="flex w-full items-center gap-2.5 px-4 py-2 text-left hover:bg-muted focus-visible:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <Icon icon={entry.icon} className="text-ink" />
                          <span className="ui-small text-ink">{entry.label}</span>
                        </button>
                      </TooltipTrigger>
                      <TooltipContent side="right" sideOffset={8}>
                        {entry.description}
                      </TooltipContent>
                    </Tooltip>
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
      </div>
      <div className="border-t border-rule p-4">
        <p className="caption">
          Drag onto the canvas or click to place at the centre.
        </p>
      </div>
    </div>
  )
}
