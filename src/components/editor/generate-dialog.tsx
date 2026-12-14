"use client"

import { useMemo, useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import {
  Graph,
  SCALE_TIER_LABELS,
  type Graph as GraphType,
  type ScaleTier,
} from "@/lib/graph/schema"
import { useGraphStore } from "@/stores/graph-store"

interface GenerateDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onApply: (graph: GraphType) => void
}

export function GenerateDialog({ open, onOpenChange, onApply }: GenerateDialogProps) {
  const tier = useGraphStore((state) => state.scaleTier)
  const setTier = useGraphStore((state) => state.setTier)
  const [prompt, setPrompt] = useState("")
  const [pendingGraph, setPendingGraph] = useState<GraphType | null>(null)
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const canvasEmpty = useGraphStore(
    (state) => state.graph.nodes.length === 0 && state.graph.groups.length === 0,
  )

  const remaining = useMemo(() => 1500 - prompt.length, [prompt.length])

  const reset = () => {
    setPendingGraph(null)
    setError(null)
    setGenerating(false)
  }

  const generate = async () => {
    if (prompt.trim().length < 3) {
      setError("Describe the system you want in a sentence or two.")
      return
    }
    setGenerating(true)
    setError(null)

    try {
      const response = await fetch("/api/ai/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, tier }),
      })
      const data = (await response.json().catch(() => null)) as
        | { graph?: unknown; error?: string }
        | null
      if (!response.ok) {
        throw new Error(data?.error ?? "Couldn't generate a design. Try again.")
      }
      const parsed = Graph.safeParse(data?.graph)
      if (!parsed.success) {
        throw new Error("The model returned an invalid design. Try again.")
      }
      if (!canvasEmpty) {
        setPendingGraph(parsed.data)
      } else {
        onApply(parsed.data)
        reset()
        setPrompt("")
        onOpenChange(false)
        toast.success("Generated")
      }
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Couldn't generate a design.",
      )
    } finally {
      setGenerating(false)
    }
  }

  const replace = () => {
    if (!pendingGraph) return
    onApply(pendingGraph)
    reset()
    setPrompt("")
    onOpenChange(false)
    toast.success("Replaced")
  }

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          onOpenChange(next)
          if (!next) reset()
        }}
      >
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle className="h2 font-light">Generate a design</DialogTitle>
            <DialogDescription className="caption">
              Describe the system and choose a scale tier. The result is a typed graph
              laid out on the 16px grid.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="generate-tier" className="ui-small text-ink">
                Scale tier
              </Label>
              <Select value={tier} onValueChange={(value) => setTier(value as ScaleTier)}>
                <SelectTrigger id="generate-tier" className="w-48">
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
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="generate-prompt" className="ui-small text-ink">
                Prompt
              </Label>
              <Textarea
                id="generate-prompt"
                value={prompt}
                maxLength={1500}
                onChange={(event) => setPrompt(event.target.value)}
                placeholder="RAG chatbot for a law firm, 10k users"
                className="min-h-28"
              />
              <p className="caption">
                {remaining < 100
                  ? `${remaining} characters left.`
                  : "Mention the workload, scale and any constraints that matter."}
              </p>
            </div>

            {error ? (
              <p className="text-[12px] leading-5 text-alert" role="alert">
                {error}
              </p>
            ) : null}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button onClick={generate} disabled={generating}>
              {generating ? "Generating" : "Generate"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(pendingGraph)} onOpenChange={() => setPendingGraph(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="h2 font-light">Replace the current design?</DialogTitle>
            <DialogDescription className="caption">
              The generated graph will replace everything on the sheet. You can undo it
              with ⌘Z.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPendingGraph(null)}>
              Cancel
            </Button>
            <Button onClick={replace}>Replace</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
