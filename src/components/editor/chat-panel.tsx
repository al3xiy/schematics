"use client"

import { useEffect, useRef, useState } from "react"
import { ArrowUp, History, Layers, Plus, X } from "lucide-react"
import { toast } from "sonner"

import {
  appendChatMessage,
  createDesignChat,
  getDesignChat,
  listDesignChats,
  renameDesignChat,
  type ChatThreadSummary,
} from "@/app/actions/chats"
import { Icon } from "@/components/icon"
import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { Graph } from "@/lib/graph/schema"
import { useGraphStore } from "@/stores/graph-store"

interface ChatPanelProps {
  isAuthenticated: boolean
  designId?: string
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

interface LocalThread {
  id: string
  title: string
  updatedAt: string
  messages: ChatMessage[]
}

const EXAMPLE_PROMPTS = [
  "Build a flow chart for an encryption as a service app where people send sensitive images, documents, or video, which are encrypted and shared by link. The app keeps content for 24 hours and then deletes it forever. Next.js frontend, Python backend, R2 storage, Better Auth.",
  "Design an event-driven order system on AWS with a Next.js frontend, Postgres, a queue and workers.",
]

const LOCAL_CHATS_KEY = "schematics:chats:new"

function newId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

function isChatMessage(value: unknown): value is ChatMessage {
  if (!value || typeof value !== "object") return false
  const message = value as Partial<ChatMessage>
  return (
    typeof message.id === "string" &&
    (message.role === "user" || message.role === "assistant") &&
    typeof message.content === "string"
  )
}

function readLocalThreads(): LocalThread[] {
  if (typeof window === "undefined") return []
  try {
    const raw = window.localStorage.getItem(LOCAL_CHATS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter(
        (thread): thread is LocalThread =>
          Boolean(thread) &&
          typeof thread === "object" &&
          typeof (thread as LocalThread).id === "string" &&
          typeof (thread as LocalThread).title === "string" &&
          Array.isArray((thread as LocalThread).messages) &&
          (thread as LocalThread).messages.every(isChatMessage),
      )
      .map((thread) => ({
        id: thread.id,
        title: thread.title,
        updatedAt:
          typeof thread.updatedAt === "string"
            ? thread.updatedAt
            : new Date().toISOString(),
        messages: thread.messages,
      }))
  } catch {
    return []
  }
}

function writeLocalThreads(threads: LocalThread[]) {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(LOCAL_CHATS_KEY, JSON.stringify(threads))
  } catch {
    // Storage can be disabled; chat still works in the current session.
  }
}

function titleFromPrompt(prompt: string) {
  const clean = prompt.replace(/\s+/g, " ").trim()
  return (clean.length > 56 ? `${clean.slice(0, 56)}…` : clean) || "New chat"
}

export function ChatPanel({
  isAuthenticated,
  designId,
  onRequireAuth,
  readOnly = false,
}: ChatPanelProps) {
  const title = useGraphStore((state) => state.title)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [threads, setThreads] = useState<ChatThreadSummary[]>([])
  const [activeChatId, setActiveChatId] = useState<string | null>(null)
  const [showHistory, setShowHistory] = useState(false)
  const [prompt, setPrompt] = useState("")
  const [thinking, setThinking] = useState(false)
  const [quota, setQuota] = useState<{ used: number } | null>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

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

  // Load saved chat threads when opening a design (or the local drafts for a new file).
  useEffect(() => {
    if (readOnly) return
    let cancelled = false

    const load = async () => {
      setActiveChatId(null)
      setMessages([])
      setShowHistory(false)
      if (!isAuthenticated) {
        setThreads([])
        return
      }
      if (designId) {
        const listed = await listDesignChats({ designId })
        if (cancelled) return
        if (!listed.ok) {
          setThreads([])
          return
        }
        setThreads(listed.data)
        const latest = listed.data[0]
        if (latest) {
          const detail = await getDesignChat({ designId, chatId: latest.id })
          if (cancelled) return
          if (detail.ok) {
            setActiveChatId(detail.data.id)
            setMessages(detail.data.messages)
          }
        }
        return
      }
      const local = readLocalThreads().sort((a, b) =>
        b.updatedAt.localeCompare(a.updatedAt),
      )
      setThreads(
        local.map((thread) => ({
          id: thread.id,
          title: thread.title,
          updatedAt: thread.updatedAt,
        })),
      )
      if (local[0]) {
        setActiveChatId(local[0].id)
        setMessages(local[0].messages)
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [designId, isAuthenticated, readOnly])

  useEffect(() => {
    const focus = () => inputRef.current?.focus()
    window.addEventListener("schematics:focus-chat", focus)
    return () => window.removeEventListener("schematics:focus-chat", focus)
  }, [])

  useEffect(() => {
    const node = scrollRef.current
    if (node) node.scrollTop = node.scrollHeight
  }, [messages, thinking, showHistory])

  const upsertThreadSummary = (thread: ChatThreadSummary) => {
    setThreads((current) => {
      const rest = current.filter((item) => item.id !== thread.id)
      return [thread, ...rest].sort((a, b) =>
        b.updatedAt.localeCompare(a.updatedAt),
      )
    })
  }

  const ensureChat = async (firstPrompt: string) => {
    if (activeChatId) return { chatId: activeChatId, created: false }
    const chatTitle = titleFromPrompt(firstPrompt)

    if (designId && isAuthenticated) {
      const created = await createDesignChat({ designId, title: chatTitle })
      if (!created.ok) {
        toast.error(created.error)
        return null
      }
      setActiveChatId(created.data.id)
      upsertThreadSummary(created.data)
      return { chatId: created.data.id, created: true }
    }

    const local: LocalThread = {
      id: `local-${newId()}`,
      title: chatTitle,
      updatedAt: new Date().toISOString(),
      messages: [],
    }
    const next = [local, ...readLocalThreads()]
    writeLocalThreads(next)
    setActiveChatId(local.id)
    setThreads(
      next.map((thread) => ({
        id: thread.id,
        title: thread.title,
        updatedAt: thread.updatedAt,
      })),
    )
    return { chatId: local.id, created: true }
  }

  const persistMessage = async (chatId: string, message: ChatMessage) => {
    if (designId && isAuthenticated && !chatId.startsWith("local-")) {
      const saved = await appendChatMessage({
        designId,
        chatId,
        role: message.role,
        content: message.content,
        detail: message.detail,
        kind: message.kind,
      })
      if (!saved.ok) toast.error(saved.error)
      return
    }
    const threadsLocal = readLocalThreads()
    const next = threadsLocal.map((thread) =>
      thread.id === chatId
        ? {
            ...thread,
            updatedAt: new Date().toISOString(),
            messages: [...thread.messages, message],
          }
        : thread,
    )
    writeLocalThreads(next)
    const updated = next.find((thread) => thread.id === chatId)
    if (updated) {
      upsertThreadSummary({
        id: updated.id,
        title: updated.title,
        updatedAt: updated.updatedAt,
      })
    }
  }

  const renameChat = async (chatId: string, nextTitle: string) => {
    const clean = nextTitle.trim().slice(0, 80)
    if (!clean) return
    if (designId && isAuthenticated && !chatId.startsWith("local-")) {
      const result = await renameDesignChat({ designId, chatId, title: clean })
      if (result.ok) {
        setThreads((current) =>
          current.map((thread) =>
            thread.id === chatId ? { ...thread, title: clean } : thread,
          ),
        )
      }
      return
    }
    const next = readLocalThreads().map((thread) =>
      thread.id === chatId ? { ...thread, title: clean } : thread,
    )
    writeLocalThreads(next)
    const updated = next.find((thread) => thread.id === chatId)
    if (updated) {
      upsertThreadSummary({
        id: updated.id,
        title: updated.title,
        updatedAt: updated.updatedAt,
      })
    }
  }

  const startNewChat = () => {
    if (thinking) return
    setActiveChatId(null)
    setMessages([])
    setShowHistory(false)
    setPrompt("")
    inputRef.current?.focus()
  }

  const openChat = async (chatId: string) => {
    if (thinking || chatId === activeChatId) {
      setShowHistory(false)
      return
    }
    if (designId && isAuthenticated && !chatId.startsWith("local-")) {
      const detail = await getDesignChat({ designId, chatId })
      if (!detail.ok) {
        toast.error(detail.error)
        return
      }
      setActiveChatId(detail.data.id)
      setMessages(detail.data.messages)
      setShowHistory(false)
      return
    }
    const thread = readLocalThreads().find((item) => item.id === chatId)
    if (!thread) return
    setActiveChatId(thread.id)
    setMessages(thread.messages)
    setShowHistory(false)
  }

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

    const userMessage: ChatMessage = { id: newId(), role: "user", content: text }
    setMessages((current) => [...current, userMessage])
    setPrompt("")
    setThinking(true)

    let chatId: string | null = null
    let createdChat = false
    try {
      const ensured = await ensureChat(text)
      chatId = ensured?.chatId ?? null
      createdChat = Boolean(ensured?.created)
      if (chatId) await persistMessage(chatId, userMessage)
    } catch {
      // Chat persistence must not block the AI request.
    }

    try {
      const response = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: text,
          tier: state.scaleTier,
          currentGraph,
          currentTitle: state.title,
        }),
      })
      const data = (await response.json().catch(() => null)) as
        | {
            graph?: unknown
            title?: string
            summary?: string
            assumptions?: string[]
            warnings?: string[]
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
      const warnings = (data?.warnings ?? []).filter(Boolean)
      const summary = data?.summary?.trim() || ""
      const detailParts = [summary]
      if (assumptions.length > 0) {
        detailParts.push(`Assumptions: ${assumptions.join("; ")}`)
      }
      if (warnings.length > 0) {
        detailParts.push(`Warnings: ${warnings.join("; ")}`)
      }
      const existingAnnotations = (state.graph.annotations ?? []).filter(
        (annotation) => annotation.kind !== "breakdown",
      )
      const nextGraph = {
        ...parsed.data,
        annotations: [...existingAnnotations, ...(parsed.data.annotations ?? [])],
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

      const assistantMessage: ChatMessage = {
        id: newId(),
        role: "assistant",
        kind: wasEmpty ? "created" : "updated",
        content: `“${nextTitle}” ${wasEmpty ? "Created" : "Updated"}`,
        detail: detailParts.filter(Boolean).join(" ") || undefined,
      }
      setMessages((current) => [...current, assistantMessage])
      if (chatId) {
        try {
          await persistMessage(chatId, assistantMessage)
          if (createdChat && nextTitle.trim()) {
            await renameChat(chatId, nextTitle)
          }
        } catch {
          // Saving history is best-effort; the diagram is already on the canvas.
        }
      }

      setTimeout(() => {
        window.dispatchEvent(new CustomEvent("schematics:fit-view"))
      }, 160)
      if (wasEmpty) toast.success("Architecture created")
      else toast.success("Architecture updated")
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Couldn't update the architecture."
      const errorMessage: ChatMessage = {
        id: newId(),
        role: "assistant",
        kind: "error",
        content: message,
      }
      setMessages((current) => [...current, errorMessage])
      if (chatId) {
        try {
          await persistMessage(chatId, errorMessage)
        } catch {
          // ignore persistence failures
        }
      }
      toast.error(message)
    } finally {
      if (mountedRef.current) setThinking(false)
    }
  }

  const used = quota?.used ?? 0
  const activeThread = threads.find((thread) => thread.id === activeChatId)

  return (
    <div className="flex h-full min-h-0 flex-col bg-panel">
      <div className="flex items-center justify-between gap-2 border-b border-rule px-4 py-3">
        <div className="min-w-0">
          <p className="truncate text-[13px] leading-5 font-medium text-ink">{title}</p>
          <p className="truncate text-[11px] leading-4 text-graphite">
            {activeThread?.title ?? "AI Chat"}
          </p>
        </div>
        {!readOnly ? (
          <div className="flex shrink-0 items-center gap-1">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="New chat"
                  onClick={startNewChat}
                  disabled={thinking}
                  className="h-7 w-7"
                >
                  <Icon icon={Plus} size={14} />
                </Button>
              </TooltipTrigger>
              <TooltipContent>New chat</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant={showHistory ? "secondary" : "ghost"}
                  size="icon-sm"
                  aria-label="Chat history"
                  onClick={() => setShowHistory((open) => !open)}
                  className="h-7 w-7"
                >
                  <Icon icon={History} size={14} />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Chat history</TooltipContent>
            </Tooltip>
          </div>
        ) : (
          <span className="rounded-md border border-rule-strong bg-elevated px-2 py-1 text-[10px] leading-none text-graphite">
            {isAuthenticated ? "Ready" : "Sign in"}
          </span>
        )}
      </div>

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        {showHistory && !readOnly ? (
          <div className="mb-4 rounded-xl border border-rule bg-elevated p-2">
            <div className="mb-1.5 flex items-center justify-between px-1">
              <span className="text-[11px] font-medium text-ink">Saved chats</span>
              <button
                type="button"
                aria-label="Close chat history"
                onClick={() => setShowHistory(false)}
                className="text-graphite hover:text-ink"
              >
                <Icon icon={X} size={13} />
              </button>
            </div>
            {threads.length === 0 ? (
              <p className="px-1 py-2 text-[12px] text-graphite">
                No saved chats yet. Your next prompt starts one.
              </p>
            ) : (
              <div className="flex max-h-56 flex-col gap-0.5 overflow-y-auto">
                {threads.map((thread) => (
                  <button
                    key={thread.id}
                    type="button"
                    onClick={() => void openChat(thread.id)}
                    className={`rounded-lg px-2 py-1.5 text-left text-[12px] leading-4 transition-colors hover:bg-panel-hover ${
                      thread.id === activeChatId ? "bg-panel-hover text-ink" : "text-graphite"
                    }`}
                  >
                    <span className="block truncate">{thread.title}</span>
                    <span className="mt-0.5 block text-[10px] text-graphite">
                      {new Date(thread.updatedAt).toLocaleDateString()}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : null}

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
                The AI plans the flow, draws the diagram on the canvas and lets you
                refine it in follow-up messages. Chats are saved with this file.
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
                <span>Planning and drawing the diagram…</span>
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
