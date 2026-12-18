"use client"

import { useEffect, useRef, useState } from "react"
import { ArrowUp, Layers } from "lucide-react"
import { toast } from "sonner"

import { Icon } from "@/components/icon"
import { Graph } from "@/lib/graph/schema"
import { useGraphStore } from "@/stores/graph-store"

interface ChatPanelProps {
  isAuthenticated: boolean
  onRequireAuth?: () => void
  readOnly?: boolean
}

interface ChatMessage {
  id: string
  role: "user" | "assistant"
  content: string
  detail?: string
  kind?: "created" | "updated" | "error"
}

const EXAMPLE_PROMPTS = [
  "Build a research agent on Next.js with an agent loop that searches the web, scrapes pages, analyses findings, drafts an email and sends it daily at 7am.",
  "Design an event-driven order system on AWS with a Next.js frontend, Postgres, a queue and workers.",
]

function newId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

export function ChatPanel({ isAuthenticated, onRequireAuth, readOnly = false }: ChatPanelProps) {
  const title = useGraphStore((state) => state.title)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [prompt, setPrompt] = useState("")
  const [thinking, setThinking] = useState(false)
  const [quota, setQuota] = useState<{ used: number } | null>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!isAuthenticated || readOnly) return
    let cancelled = false
    fetch("/api/ai/quota")
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { used?: number; authenticated?: boolean } | null) => {
        if (cancelled || !data?.authenticated) return
        setQuota({ used: data.used ?? 0 })
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [isAuthenticated, readOnly])

  useEffect(() => {
    const focus = () => inputRef.current?.focus()
    window.addEventListener("schematics:focus-chat", focus)
    return () => window.removeEventListener("schematics:focus-chat", focus)
  }, [])

  useEffect(() => {
    const node = scrollRef.current
    if (node) node.scrollTop = node.scrollHeight
  }, [messages, thinking])

  const submit = async () => {
    const text = prompt.trim()
    if (text.length < 3 || thinking) return
    if (!isAuthenticated) {
      onRequireAuth?.()
      return
    }

    const state = useGraphStore.getState()
    const wasEmpty = state.graph.nodes.length === 0 && state.graph.groups.length === 0
    const currentGraph = wasEmpty
      ? undefined
      : { ...state.graph, document: undefined }

    setMessages((current) => [
      ...current,
      { id: newId(), role: "user", content: text },
    ])
    setPrompt("")
    setThinking(true)

    try {
      const response = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: text, tier: state.scaleTier, currentGraph }),
      })
      const data = (await response.json().catch(() => null)) as
        | {
            graph?: unknown
            title?: string
            summary?: string
            assumptions?: string[]
            quota?: { used: number }
            error?: string
          }
        | null

      if (!response.ok) {
        throw new Error(data?.error ?? "Couldn't update the architecture. Try again.")
      }

      const parsed = Graph.safeParse(data?.graph)
      if (!parsed.success) {
        throw new Error("The model returned an invalid architecture. Try again.")
      }

      const nextTitle = data?.title?.trim() || state.title
      const assumptions = (data?.assumptions ?? []).filter(Boolean)
      const summary = data?.summary?.trim() || ""
      const detailParts = [summary]
      if (assumptions.length > 0) {
        detailParts.push(
          `Assumptions: ${assumptions.join("; ")}`,
        )
      }
      const nextGraph = {
        ...parsed.data,
        annotations: parsed.data.annotations ?? state.graph.annotations,
        document:
          parsed.data.document ??
          (wasEmpty || !state.graph.document
            ? `# ${nextTitle}\n\n${summary}`.trim()
            : state.graph.document),
      }

      const store = useGraphStore.getState()
      store.setGraph(nextGraph)
      store.setTitle(nextTitle.slice(0, 120))
      store.setSelection(null)
      store.clearHighlight()

      if (data?.quota) setQuota({ used: data.quota.used })
      else setQuota((current) => (current ? { used: current.used + 1 } : current))

      setMessages((current) => [
        ...current,
        {
          id: newId(),
          role: "assistant",
          kind: wasEmpty ? "created" : "updated",
          content: `“${nextTitle}” ${wasEmpty ? "Created" : "Updated"}`,
          detail: detailParts.filter(Boolean).join(" ") || undefined,
        },
      ])

      setTimeout(() => {
        window.dispatchEvent(new CustomEvent("schematics:fit-view"))
      }, 160)
      if (wasEmpty) toast.success("Architecture created")
      else toast.success("Architecture updated")
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Couldn't update the architecture."
      setMessages((current) => [
        ...current,
        { id: newId(), role: "assistant", kind: "error", content: message },
      ])
      toast.error(message)
    } finally {
      setThinking(false)
    }
  }

  const used = quota?.used ?? 0

  return (
    <div className="flex h-full min-h-0 flex-col bg-panel">
      <div className="flex items-center justify-between gap-3 border-b border-rule px-4 py-3">
        <div className="min-w-0">
          <p className="truncate text-[13px] leading-5 font-medium text-ink">{title}</p>
          <p className="text-[11px] leading-4 text-graphite">AI Chat</p>
        </div>
        <span className="rounded-md border border-rule-strong bg-elevated px-2 py-1 text-[10px] leading-none text-graphite">
          {isAuthenticated ? "Ready" : "Sign in"}
        </span>
      </div>

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        {readOnly ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
            <p className="text-[13px] font-medium text-ink">Read-only shared view</p>
            <p className="max-w-[30ch] text-[12px] leading-5 text-graphite">
              AI chat is available in the editor. This link shows the shared diagram
              exactly as it was designed.
            </p>
          </div>
        ) : messages.length === 0 ? (
          <div className="flex h-full flex-col justify-center gap-4">
            <div className="flex flex-col gap-1.5">
              <p className="text-[14px] leading-5 font-medium text-ink">
                Describe the product you want.
              </p>
              <p className="text-[12px] leading-5 text-graphite">
                The AI draws the whole architecture on the canvas: containers, services,
                data stores, external APIs and the connections between them.
              </p>
            </div>
            <div className="flex flex-col gap-2">
              {EXAMPLE_PROMPTS.map((example) => (
                <button
                  key={example}
                  type="button"
                  onClick={() => {
                    setPrompt(example)
                    inputRef.current?.focus()
                  }}
                  className="rounded-lg border border-rule bg-elevated px-3 py-2.5 text-left text-[12px] leading-5 text-graphite transition-colors hover:border-node-blue hover:text-ink"
                >
                  {example}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {messages.map((message) =>
              message.role === "user" ? (
                <div
                  key={message.id}
                  className="ml-3 rounded-xl border border-rule-strong bg-elevated px-3.5 py-3 text-[13px] leading-5 text-ink"
                >
                  {message.content}
                </div>
              ) : (
                <div key={message.id} className="flex items-start gap-2.5">
                  <span className="mt-0.5 text-graphite">
                    <Icon icon={Layers} size={16} />
                  </span>
                  <div className="min-w-0">
                    <p
                      className={`text-[13px] leading-5 ${
                        message.kind === "error" ? "text-alert" : "text-ink"
                      }`}
                    >
                      {message.content}
                    </p>
                    {message.detail ? (
                      <p className="mt-1 text-[12px] leading-5 text-graphite">
                        {message.detail}
                      </p>
                    ) : null}
                  </div>
                </div>
              ),
            )}
            {thinking ? (
              <div className="flex items-center gap-2.5 text-[13px] text-graphite">
                <span className="animate-pulse">
                  <Icon icon={Layers} size={16} />
                </span>
                <span>Drawing the architecture…</span>
              </div>
            ) : null}
          </div>
        )}
      </div>

      {!readOnly ? (
      <div className="border-t border-rule px-4 pt-3 pb-4">
        <div className="mb-3 flex items-center justify-between gap-2 text-[11px] leading-4 text-graphite">
          <span>
            {isAuthenticated
              ? `${used} AI ${used === 1 ? "request" : "requests"} today · no app limit`
              : "Sign in to use AI chat"}
          </span>
          <a href="/settings" className="truncate text-node-blue hover:underline">
            Models & usage
          </a>
        </div>

        <div className="rounded-xl border border-node-blue/70 bg-elevated p-2 focus-within:border-node-blue">
          <textarea
            ref={inputRef}
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault()
                void submit()
              }
            }}
            rows={3}
            placeholder={
              "Ask for a diagram, a document, or a change to this file.\nPress / to add files."
            }
            aria-label="Describe the architecture"
            className="w-full resize-none bg-transparent px-1.5 py-1 text-[13px] leading-5 text-ink placeholder:text-graphite focus:outline-none"
          />
          <div className="mt-1 flex items-center justify-between gap-2">
            <span className="px-1 text-[11px] text-graphite">Architecture</span>
            <button
              type="button"
              onClick={() => void submit()}
              disabled={thinking || prompt.trim().length < 3}
              aria-label="Send prompt"
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-node-blue text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Icon icon={ArrowUp} size={16} />
            </button>
          </div>
        </div>
      </div>
      ) : null}
    </div>
  )
}
