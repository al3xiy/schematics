"use client"

import { Markdown } from "./markdown"
import { useGraphStore } from "@/stores/graph-store"

interface DocumentPaneProps {
  readOnly?: boolean
}

export function DocumentPane({ readOnly = false }: DocumentPaneProps) {
  const title = useGraphStore((state) => state.title)
  const document = useGraphStore((state) => state.graph.document ?? "")
  const setDocument = useGraphStore((state) => state.setDocument)

  return (
    <div className="flex h-full min-h-0 flex-col bg-panel">
      <div className="flex h-11 shrink-0 items-center justify-between border-b border-rule px-5">
        <span className="text-[11px] font-medium tracking-wide text-graphite uppercase">
          Document
        </span>
        <span className="text-[11px] text-graphite">Markdown</span>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-8 py-8">
        <div className="mx-auto flex max-w-[720px] flex-col gap-6">
          <h1 className="text-[30px] leading-9 font-normal text-ink">{title}</h1>
          {readOnly ? (
            document.trim() ? (
              <Markdown text={document} />
            ) : (
              <p className="text-[13px] leading-6 text-graphite">
                This design has no document yet.
              </p>
            )
          ) : (
            <>
              <textarea
                value={document}
                onChange={(event) => setDocument(event.target.value)}
                placeholder={`# ${title}\n\nDescribe the architecture, decisions and open questions here.`}
                aria-label="Architecture document"
                className="min-h-[360px] w-full resize-none border-0 bg-transparent text-[14px] leading-7 text-ink placeholder:text-graphite focus:outline-none"
              />
              {document.trim() ? (
                <div className="border-t border-rule pt-6">
                  <p className="mb-3 text-[11px] font-medium tracking-wide text-graphite uppercase">
                    Preview
                  </p>
                  <Markdown text={document} />
                </div>
              ) : null}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
