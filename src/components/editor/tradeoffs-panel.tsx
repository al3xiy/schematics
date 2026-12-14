"use client"

import Link from "next/link"
import { useEffect } from "react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { CATALOG } from "@/lib/graph/catalog"
import { SCALE_TIER_LABELS } from "@/lib/graph/schema"
import { useGraphStore } from "@/stores/graph-store"
import { Markdown } from "./markdown"
import { useAiStream } from "./use-ai-stream"

interface TradeoffsPanelProps {
  isAuthenticated: boolean
  onRequireAuth?: () => void
}

export function TradeoffsPanel({
  isAuthenticated,
  onRequireAuth,
}: TradeoffsPanelProps) {
  const selection = useGraphStore((state) => state.selection)
  const graph = useGraphStore((state) => state.graph)
  const tier = useGraphStore((state) => state.scaleTier)

  const node =
    selection?.type === "node"
      ? graph.nodes.find((candidate) => candidate.id === selection.id)
      : undefined

  const { text, streaming, error, start, stop, reset } = useAiStream()

  useEffect(() => {
    reset()
  }, [node?.id, reset])

  if (!node) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
        <p className="ui-small text-ink">Nothing selected</p>
        <p className="caption max-w-[28ch]">
          Select a component on the sheet to compare its trade-offs at this scale.
        </p>
      </div>
    )
  }

  const entry = CATALOG[node.kind]

  const explain = () => {
    if (!isAuthenticated) {
      onRequireAuth?.()
      return
    }
    void start("/api/ai/explain", {
      mode: "node",
      graph,
      tier,
      nodeId: node.id,
    })
  }

  return (
    <div className="flex h-full flex-col overflow-y-auto">
      <div className="border-b border-rule p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <h2 className="truncate text-[15px] leading-5 font-normal text-ink">
              {node.label}
            </h2>
            <span className="caption">{entry.label}</span>
          </div>
          <Badge variant="outline">×{node.props.replicas}</Badge>
        </div>
        {node.props.technology ? (
          <p className="caption mt-2">{node.props.technology}</p>
        ) : null}
        {node.props.notes ? (
          <p className="mt-2 text-[12px] leading-5 text-graphite">{node.props.notes}</p>
        ) : null}
      </div>

      <div className="flex flex-col gap-3 p-4">
        <p className="caption">
          Trade-offs at {SCALE_TIER_LABELS[tier].toLowerCase()}.
        </p>
        <div className="flex items-center gap-3">
          {streaming ? (
            <button
              type="button"
              onClick={stop}
              className="text-[13px] text-graphite underline underline-offset-4"
            >
              Stop
            </button>
          ) : (
            <button
              type="button"
              onClick={explain}
              className="text-[13px] text-draft underline underline-offset-4"
            >
              {text ? "Explain again" : "Explain trade-offs"}
            </button>
          )}
        </div>

        {!isAuthenticated ? (
          <p className="caption">
            <Link href="/sign-in" className="text-draft underline underline-offset-4">
              Sign in
            </Link>{" "}
            to explain trade-offs with AI.
          </p>
        ) : null}

        {error ? (
          <div className="flex flex-col gap-2">
            <p className="text-[12px] leading-5 text-alert">{error}</p>
            <Button variant="outline" size="sm" onClick={explain} className="w-fit">
              Retry
            </Button>
          </div>
        ) : null}

        {text ? (
          <div>
            <Markdown text={text} />
            {streaming ? (
              <span className="inline-block h-3 w-2 animate-pulse bg-draft align-middle" />
            ) : null}
          </div>
        ) : (
          <p className="caption">
            Compares alternatives, operational cost and what changes at the next tier.
          </p>
        )}
      </div>
    </div>
  )
}
