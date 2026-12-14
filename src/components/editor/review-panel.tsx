"use client"

import Link from "next/link"
import { useMemo, useRef } from "react"
import { toast } from "sonner"

import { saveAnalysis } from "@/app/actions/designs"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { hashGraph } from "@/lib/graph/hash"
import { groupFindings, runRules, type Finding, type Severity } from "@/lib/rules"
import { useGraphStore } from "@/stores/graph-store"
import { Markdown } from "./markdown"
import { useAiStream } from "./use-ai-stream"

interface ReviewPanelProps {
  isAuthenticated: boolean
  designId?: string
  onRequireAuth?: () => void
  readOnly?: boolean
}

const SEVERITY_LABELS: Record<Severity, string> = {
  critical: "Critical",
  warning: "Warning",
  info: "Info",
}

function SeverityBadge({ severity }: { severity: Severity }) {
  if (severity === "critical") {
    return <Badge variant="destructive">Critical</Badge>
  }
  if (severity === "warning") {
    return <Badge variant="warning">Warning</Badge>
  }
  return <Badge variant="secondary">Info</Badge>
}

export function ReviewPanel({
  isAuthenticated,
  designId,
  onRequireAuth,
  readOnly = false,
}: ReviewPanelProps) {
  const graph = useGraphStore((state) => state.graph)
  const tier = useGraphStore((state) => state.scaleTier)
  const highlight = useGraphStore((state) => state.highlight)
  const highlightFinding = useGraphStore((state) => state.highlightFinding)

  const findings = useMemo(() => runRules(graph, tier), [graph, tier])
  const grouped = useMemo(() => groupFindings(findings), [findings])
  const hashRef = useRef<string | null>(null)

  const { text, streaming, error, start, stop } = useAiStream({
    onFinish: (markdown) => {
      if (!designId || !hashRef.current || !markdown.trim()) return
      void saveAnalysis({
        designId,
        graphHash: hashRef.current,
        markdown,
      }).then((result) => {
        if (result.ok) toast.success("Analysis saved")
      })
    },
  })

  const explain = async () => {
    if (!isAuthenticated) {
      onRequireAuth?.()
      return
    }
    hashRef.current = await hashGraph(graph)
    void start("/api/ai/explain", {
      mode: "review",
      graph,
      tier,
      findings,
    })
  }

  const activeKey = highlight ? `${highlight.severity}:${highlight.ids.join(",")}` : null
  const total = findings.length
  const tierName = tier === "prototype" ? "prototype" : tier

  return (
    <div className="flex h-full flex-col overflow-y-auto">
      <div className="border-b border-rule p-4">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="ui-small text-ink">Review</h2>
          <span className="caption">
            {total === 0
              ? "No findings"
              : `${total} ${total === 1 ? "finding" : "findings"}`}
          </span>
        </div>
        <p className="caption mt-1">
          Deterministic checks for the {tierName} tier.
        </p>
      </div>

      {total === 0 ? (
        <div className="flex flex-col gap-4 p-4">
          <p className="ui-small text-ink">
            No problems found for the {tierName} tier.
          </p>
          <p className="caption">
            Add components or raise the tier to check further.
          </p>
        </div>
      ) : (
        <Accordion
          type="multiple"
          defaultValue={["critical", "warning", "info"]}
          className="rounded-none border-0"
        >
          {(["critical", "warning", "info"] as Severity[]).map((severity) => {
            const list = grouped[severity]
            if (list.length === 0) return null
            return (
              <AccordionItem
                key={severity}
                value={severity}
                className="border-b border-rule data-open:bg-transparent"
              >
                <AccordionTrigger className="items-center p-3 text-[13px] font-normal hover:no-underline">
                  <span className="flex items-center gap-2">
                    <SeverityBadge severity={severity} />
                    <span className="text-graphite">
                      {list.length} {SEVERITY_LABELS[severity].toLowerCase()}
                    </span>
                  </span>
                </AccordionTrigger>
                <AccordionContent className="px-0 pb-0">
                  <ul>
                    {list.map((finding: Finding) => {
                      const key = `${finding.severity}:${finding.nodeIds.join(",")}`
                      const active = activeKey === key
                      return (
                        <li key={finding.id} className="border-t border-rule">
                          <button
                            type="button"
                            onClick={() =>
                              highlightFinding(finding.nodeIds, finding.severity)
                            }
                            className={`flex w-full flex-col gap-1 p-3 text-left hover:bg-muted focus-visible:bg-muted ${
                              active ? "bg-muted" : ""
                            }`}
                          >
                            <span className="ui-small text-ink">{finding.title}</span>
                            <span className="text-[12px] leading-5 text-graphite">
                              {finding.why}
                            </span>
                            <span className="mt-1 text-[12px] leading-5 text-draft">
                              {finding.fix}
                            </span>
                            {finding.nodeIds.length === 0 ? (
                              <span className="caption">Whole design</span>
                            ) : null}
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                </AccordionContent>
              </AccordionItem>
            )
          })}
        </Accordion>
      )}

      <div className="mt-auto border-t border-rule p-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="ui-small text-ink">Analysis</h3>
          {streaming ? (
            <button
              type="button"
              onClick={stop}
              className="text-[12px] text-graphite underline underline-offset-4"
            >
              Stop
            </button>
          ) : total > 0 ? (
            <button
              type="button"
              onClick={explain}
              className="text-[13px] text-draft underline underline-offset-4"
            >
              {text ? "Explain again" : "Explain review"}
            </button>
          ) : null}
        </div>

        {!isAuthenticated && total > 0 ? (
          <p className="caption mt-2">
            <Link href="/sign-in" className="text-draft underline underline-offset-4">
              Sign in
            </Link>{" "}
            to explain these findings with AI.
          </p>
        ) : null}

        {error ? (
          <div className="mt-3 flex flex-col gap-2">
            <p className="text-[12px] leading-5 text-alert">{error}</p>
            <Button variant="outline" size="sm" onClick={explain} className="w-fit">
              Retry
            </Button>
          </div>
        ) : null}

        {text ? (
          <div className="mt-3">
            <Markdown text={text} />
            {streaming ? (
              <span className="inline-block h-3 w-2 animate-pulse bg-draft align-middle" />
            ) : null}
          </div>
        ) : !streaming && !error && isAuthenticated && total > 0 ? (
          <p className="caption mt-2">
            Ask for the trade-offs of fixing these findings at this tier.
          </p>
        ) : null}

        {readOnly ? null : null}
      </div>
    </div>
  )
}
