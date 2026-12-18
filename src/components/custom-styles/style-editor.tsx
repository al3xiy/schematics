"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import { ArrowLeft, Check, Save, Trash2 } from "lucide-react"
import { toast } from "sonner"

import { deleteCustomStyle, updateCustomStyle } from "@/app/actions/styles"
import { Icon } from "@/components/icon"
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
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { ACTIVE_STYLE_KEY, type CustomStyleData } from "@/lib/styles/defaults"

interface StyleEditorProps {
  style: CustomStyleData
}

const FONT_OPTIONS = [
  { value: "Jost", label: "Jost" },
  { value: "Inter, sans-serif", label: "Sans" },
  { value: "Georgia, serif", label: "Serif" },
  { value: "ui-monospace, monospace", label: "Mono" },
]

export function StyleEditor({ style }: StyleEditorProps) {
  const router = useRouter()
  const [name, setName] = useState(style.name)
  const [palette, setPalette] = useState(style.palette)
  const [typography, setTypography] = useState(style.typography)
  const [defaults, setDefaults] = useState(style.defaults)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [saved, setSaved] = useState(false)
  const [pending, startTransition] = useTransition()

  const save = () => {
    startTransition(async () => {
      const result = await updateCustomStyle({
        styleId: style.id,
        name: name.trim() || style.name,
        palette,
        typography,
        defaults,
        sourceName: style.sourceName ?? undefined,
      })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      setSaved(true)
      setTimeout(() => setSaved(false), 1600)
      toast.success("Style saved")
      router.refresh()
    })
  }

  const apply = () => {
    const next = { ...style, name, palette, typography, defaults }
    try {
      window.localStorage.setItem(ACTIVE_STYLE_KEY, JSON.stringify(next))
      window.dispatchEvent(new Event("schematics:style-changed"))
      toast.success("Style applied to the editor")
    } catch {
      toast.error("Couldn't apply the style.")
    }
  }

  const remove = () => {
    startTransition(async () => {
      const result = await deleteCustomStyle({ styleId: style.id })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      setDeleteOpen(false)
      toast.success("Style deleted")
      router.push("/custom-styles")
      router.refresh()
    })
  }

  const setPaletteValue = (key: keyof typeof palette, value: string) => {
    setPalette((current) => ({ ...current, [key]: value }))
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex h-16 items-center justify-between gap-4 px-8">
        <div className="flex items-center gap-3">
          <Link
            href="/custom-styles"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-rule-strong bg-elevated text-graphite hover:text-ink"
            aria-label="Back to custom styles"
          >
            <Icon icon={ArrowLeft} size={15} />
          </Link>
          <h1 className="text-[14px] font-medium text-ink">Style: {name}</h1>
          {style.sourceName ? (
            <span className="text-[11px] text-graphite">from {style.sourceName}</span>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setDeleteOpen(true)}
            disabled={pending}
          >
            <Icon icon={Trash2} size={14} />
            Delete
          </Button>
          <Button type="button" size="sm" onClick={save} disabled={pending}>
            <Icon icon={saved ? Check : Save} size={14} />
            {saved ? "Saved" : "Save style"}
          </Button>
        </div>
      </div>

      <div className="grid flex-1 grid-cols-1 gap-8 overflow-y-auto px-8 pb-10 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="flex flex-col gap-4">
          <div
            className="flex min-h-[360px] items-center justify-center rounded-2xl border p-8"
            style={{
              background: palette.background,
              borderColor: palette.edge,
              fontFamily: typography.fontFamily,
              fontWeight: typography.fontWeight,
            }}
          >
            <div className="relative flex w-full max-w-[460px] flex-col items-center gap-8">
              <div
                className="absolute inset-0 rounded-2xl border"
                style={{ borderColor: `${palette.edge}55` }}
              />
              <div
                className="relative z-10 mt-8 flex items-center justify-around gap-6"
                style={{ width: "100%" }}
              >
                <div
                  className="flex h-[62px] w-[148px] items-center justify-center px-3 text-center text-[12px]"
                  style={{
                    background: palette.surface,
                    border: `${defaults.strokeWidth}px solid ${palette.node}`,
                    borderRadius: defaults.nodeRadius,
                    color: palette.ink,
                    boxShadow:
                      defaults.styleMode === "shadow"
                        ? "0 10px 24px rgba(0,0,0,0.45)"
                        : defaults.styleMode === "outline"
                          ? `0 0 0 2px ${palette.accent}44`
                          : "none",
                  }}
                >
                  API Gateway
                </div>
                <svg width="60" height="16" className="shrink-0">
                  <line
                    x1="0"
                    y1="8"
                    x2="52"
                    y2="8"
                    stroke={palette.edge}
                    strokeWidth={1.5}
                  />
                  <polygon points="60,8 50,3 50,13" fill={palette.edge} />
                </svg>
                <div
                  className="flex h-[62px] w-[148px] items-center justify-center px-3 text-center text-[12px]"
                  style={{
                    background: palette.surface,
                    border: `${defaults.strokeWidth}px solid ${palette.accent}`,
                    borderRadius: defaults.nodeRadius,
                    color: palette.ink,
                    boxShadow:
                      defaults.styleMode === "shadow"
                        ? "0 10px 24px rgba(0,0,0,0.45)"
                        : defaults.styleMode === "outline"
                          ? `0 0 0 2px ${palette.accent}44`
                          : "none",
                  }}
                >
                  Backend service
                </div>
              </div>
              <div className="relative z-10 mb-8 flex items-center gap-3 text-[11px]"
                style={{ color: palette.edge }}>
                {style.name} · palette, type and defaults preview
              </div>
            </div>
          </div>
          <p className="text-[12px] leading-5 text-graphite">
            Apply this style to the editor and new diagrams will use its background,
            surfaces, typography, node radius and stroke defaults.
          </p>
          <Button type="button" variant="outline" onClick={apply} className="w-fit">
            Apply style in editor
          </Button>
        </div>

        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <Label htmlFor="style-name" className="ui-small text-ink">
              Style name
            </Label>
            <Input
              id="style-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={80}
            />
          </div>

          <div className="flex flex-col gap-3">
            <h2 className="ui-small text-ink">Palette</h2>
            <div className="grid grid-cols-2 gap-3">
              {(
                [
                  ["background", "Background"],
                  ["surface", "Surface"],
                  ["ink", "Text"],
                  ["accent", "Accent"],
                  ["node", "Node border"],
                  ["edge", "Edge"],
                ] as [keyof typeof palette, string][]
              ).map(([key, label]) => (
                <label key={key} className="flex flex-col gap-1.5">
                  <span className="caption">{label}</span>
                  <span className="flex items-center gap-2">
                    <input
                      type="color"
                      value={palette[key].startsWith("#") ? palette[key] : "#1b1d21"}
                      onChange={(event) => setPaletteValue(key, event.target.value)}
                      className="h-9 w-10 cursor-pointer rounded-md border border-rule-strong bg-elevated p-1"
                      aria-label={`${label} color`}
                    />
                    <Input
                      value={palette[key]}
                      onChange={(event) => setPaletteValue(key, event.target.value)}
                      className="h-9 text-[12px]"
                    />
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-3 border-t border-rule pt-5">
            <h2 className="ui-small text-ink">Typography</h2>
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="style-font" className="caption">
                  Font
                </Label>
                <Select
                  value={
                    FONT_OPTIONS.some((option) => option.value === typography.fontFamily)
                      ? typography.fontFamily
                      : "Jost"
                  }
                  onValueChange={(value) =>
                    setTypography((current) => ({ ...current, fontFamily: value }))
                  }
                >
                  <SelectTrigger id="style-font" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {FONT_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="style-weight" className="caption">
                  Weight
                </Label>
                <Input
                  id="style-weight"
                  type="number"
                  min={200}
                  max={700}
                  step={100}
                  value={typography.fontWeight}
                  onChange={(event) =>
                    setTypography((current) => ({
                      ...current,
                      fontWeight: Number(event.target.value) || 400,
                    }))
                  }
                />
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-3 border-t border-rule pt-5">
            <h2 className="ui-small text-ink">Defaults</h2>
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="style-radius" className="caption">
                  Node radius
                </Label>
                <Input
                  id="style-radius"
                  type="number"
                  min={0}
                  max={32}
                  value={defaults.nodeRadius}
                  onChange={(event) =>
                    setDefaults((current) => ({
                      ...current,
                      nodeRadius: Number(event.target.value) || 0,
                    }))
                  }
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="style-stroke" className="caption">
                  Stroke width
                </Label>
                <Input
                  id="style-stroke"
                  type="number"
                  min={0.5}
                  max={6}
                  step={0.5}
                  value={defaults.strokeWidth}
                  onChange={(event) =>
                    setDefaults((current) => ({
                      ...current,
                      strokeWidth: Number(event.target.value) || 1.5,
                    }))
                  }
                />
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="style-mode" className="caption">
                Style mode
              </Label>
              <Select
                value={defaults.styleMode}
                onValueChange={(value) =>
                  setDefaults((current) => ({
                    ...current,
                    styleMode: value as typeof defaults.styleMode,
                  }))
                }
              >
                <SelectTrigger id="style-mode" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="plain">Plain</SelectItem>
                  <SelectItem value="shadow">Shadow</SelectItem>
                  <SelectItem value="outline">Outline</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
      </div>

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this style?</AlertDialogTitle>
            <AlertDialogDescription>
              “{style.name}” is removed permanently.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault()
                remove()
              }}
              className="bg-alert text-white hover:bg-alert/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
