"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useRef, useState } from "react"
import { LoaderCircle, Upload } from "lucide-react"
import { toast } from "sonner"

import { createCustomStyle } from "@/app/actions/styles"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  DEFAULT_STYLE_DEFAULTS,
  DEFAULT_STYLE_PALETTE,
  DEFAULT_STYLE_TYPOGRAPHY,
  defaultStyleName,
  type CustomStyleData,
} from "@/lib/styles/defaults"
import { extractPaletteFromFile } from "@/lib/styles/extract"

interface StyleGeneratorProps {
  userName: string
  existingStyles: CustomStyleData[]
}

function uniqueStyleName(base: string, existing: CustomStyleData[]) {
  const names = new Set(existing.map((style) => style.name.toLowerCase()))
  if (!names.has(base.toLowerCase())) return base
  let index = 2
  while (names.has(`${base} ${index}`.toLowerCase())) index += 1
  return `${base} ${index}`
}

export function StyleGenerator({ userName, existingStyles }: StyleGeneratorProps) {
  const router = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)
  const [link, setLink] = useState("")
  const [dragging, setDragging] = useState(false)
  const [selectedFiles, setSelectedFiles] = useState<File[]>([])
  const [busy, setBusy] = useState<string | null>(null)

  const baseName = defaultStyleName(userName)

  const createStyle = async (input: {
    name: string
    palette: typeof DEFAULT_STYLE_PALETTE
    sourceName?: string
    goToEditor?: boolean
  }) => {
    setBusy("Analysing examples and creating your style…")
    try {
      const result = await createCustomStyle({
        name: input.name,
        palette: input.palette,
        typography: DEFAULT_STYLE_TYPOGRAPHY,
        defaults: DEFAULT_STYLE_DEFAULTS,
        sourceName: input.sourceName,
      })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      toast.success("Style created")
      if (input.goToEditor === false) {
        router.refresh()
      } else {
        router.push(`/custom-styles/${result.data.id}`)
      }
    } finally {
      setBusy(null)
    }
  }

  const handleFiles = async (files: File[]) => {
    if (files.length === 0) return
    setSelectedFiles(files)
    const palette = await extractPaletteFromFile(files[0])
    await createStyle({
      name: uniqueStyleName(baseName, existingStyles),
      palette,
      sourceName: files[0].name,
    })
  }

  const handleDrop = (event: React.DragEvent) => {
    event.preventDefault()
    setDragging(false)
    const files = Array.from(event.dataTransfer.files ?? [])
    if (files.length > 0) void handleFiles(files)
  }

  const handleLink = () => {
    const value = link.trim()
    if (!value) return
    let sourceName = value
    try {
      sourceName = new URL(value).hostname || value
    } catch {
      sourceName = value
    }
    void createStyle({
      name: uniqueStyleName(baseName, existingStyles),
      palette: DEFAULT_STYLE_PALETTE,
      sourceName,
    })
    setLink("")
  }

  const startBlank = () => {
    void createStyle({
      name: uniqueStyleName(baseName, existingStyles),
      palette: DEFAULT_STYLE_PALETTE,
      sourceName: "Blank style",
    })
  }

  const working = Boolean(busy)

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex h-16 items-center justify-between px-8">
        <div className="flex items-center gap-2 text-[14px] font-medium text-ink">
          <span>Style: {baseName}</span>
        </div>
        <span className="rounded-lg border border-rule-strong bg-elevated px-2.5 py-1 text-[11px] text-graphite">
          Ctrl K
        </span>
      </div>

      <div className="flex flex-1 items-center justify-center px-8 pb-16">
        <div className="w-full max-w-[620px] rounded-2xl border border-rule-strong bg-panel p-10 text-center shadow-2xl">
          <div className="mx-auto mb-6 flex h-12 w-12 items-center justify-center rounded-xl border border-rule-strong bg-elevated text-node-blue">
            {working ? (
              <LoaderCircle size={22} className="animate-spin" />
            ) : (
              <Upload size={20} />
            )}
          </div>
          <h1 className="text-[22px] leading-7 font-medium text-ink">
            {busy ?? "Drop example diagrams to generate a style"}
          </h1>
          <p className="mx-auto mt-2 max-w-[52ch] text-[13px] leading-5 text-graphite">
            AI deduces palette, type &amp; defaults — created instantly, editable after.
          </p>
          <p className="mt-2 text-[11px] text-graphite">
            PNG, JPG, VSDX, drawio, PDF or PPTX · self-hosted, no app-side limit
          </p>

          <div
            onDragOver={(event) => {
              event.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            className={`mt-6 rounded-xl border border-dashed p-4 transition-colors ${
              dragging ? "border-node-blue bg-node-blue/5" : "border-rule-strong"
            }`}
          >
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button
                type="button"
                onClick={() => inputRef.current?.click()}
                disabled={working}
              >
                Browse files
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={startBlank}
                disabled={working}
              >
                Start blank instead
              </Button>
            </div>
            {selectedFiles.length > 0 ? (
              <p className="mt-3 truncate text-[11px] text-graphite">
                {selectedFiles.map((file) => file.name).join(", ")}
              </p>
            ) : null}
          </div>

          <input
            ref={inputRef}
            type="file"
            multiple
            accept="image/*,.drawio,.vsdx,.pdf,.pptx"
            className="hidden"
            onChange={(event) => {
              const files = Array.from(event.target.files ?? [])
              void handleFiles(files)
              event.target.value = ""
            }}
          />

          <div className="my-6 flex items-center gap-3 text-[11px] text-graphite">
            <span className="h-px flex-1 bg-rule" />
            or paste a link
            <span className="h-px flex-1 bg-rule" />
          </div>

          <div className="flex items-center gap-2">
            <Input
              value={link}
              onChange={(event) => setLink(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") handleLink()
              }}
              placeholder="Paste a Schematics file or diagram URL…"
              aria-label="Paste a diagram URL"
              disabled={working}
              className="h-10"
            />
            <Button
              type="button"
              variant="outline"
              onClick={handleLink}
              disabled={working || link.trim().length === 0}
              className="h-10"
            >
              Add
            </Button>
          </div>

          {existingStyles.length > 0 ? (
            <div className="mt-10 border-t border-rule pt-5 text-left">
              <p className="mb-2 text-[11px] font-medium tracking-wide text-graphite uppercase">
                Your styles
              </p>
              <div className="flex flex-col gap-1.5">
                {existingStyles.map((style) => (
                  <Link
                    key={style.id}
                    href={`/custom-styles/${style.id}`}
                    className="flex items-center justify-between gap-3 rounded-lg border border-rule bg-elevated px-3 py-2 text-[12px] text-ink hover:border-node-blue"
                  >
                    <span className="flex items-center gap-2">
                      <span
                        className="h-3 w-3 rounded-full border border-white/20"
                        style={{ background: style.palette.accent }}
                      />
                      {style.name}
                    </span>
                    <span className="text-[10px] text-graphite">
                      {style.sourceName ?? "Custom style"}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
