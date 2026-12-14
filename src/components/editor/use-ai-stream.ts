"use client"

import { useCallback, useEffect, useRef, useState } from "react"

interface AiStreamOptions {
  onFinish?: (text: string) => void
}

export function useAiStream({ onFinish }: AiStreamOptions = {}) {
  const [text, setText] = useState("")
  const [streaming, setStreaming] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const onFinishRef = useRef(onFinish)
  useEffect(() => {
    onFinishRef.current = onFinish
  }, [onFinish])

  const stop = useCallback(() => {
    abortRef.current?.abort()
    abortRef.current = null
    setStreaming(false)
  }, [])

  const start = useCallback(async (url: string, body: unknown) => {
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    setText("")
    setError(null)
    setStreaming(true)

    let timedOut = false
    const timeout = setTimeout(() => {
      timedOut = true
      controller.abort()
    }, 65_000)

    let accumulated = ""

    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: controller.signal,
      })

      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as
          | { error?: string }
          | null
        throw new Error(data?.error ?? "The request failed. Try again.")
      }

      const reader = response.body?.getReader()
      if (!reader) throw new Error("The response was empty. Try again.")

      const decoder = new TextDecoder()
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        accumulated += decoder.decode(value, { stream: true })
        setText(accumulated)
      }
      accumulated += decoder.decode()
      setText(accumulated)
      onFinishRef.current?.(accumulated)
    } catch (caught) {
      if (controller.signal.aborted) {
        if (timedOut) {
          setError("The model took longer than 60 seconds. Try again.")
        }
      } else {
        setError(
          caught instanceof Error
            ? caught.message
            : "Couldn't reach the model. Try again.",
        )
      }
    } finally {
      clearTimeout(timeout)
      setStreaming(false)
      abortRef.current = null
    }
  }, [])

  const reset = useCallback(() => {
    abortRef.current?.abort()
    abortRef.current = null
    setText("")
    setError(null)
    setStreaming(false)
  }, [])

  return { text, streaming, error, start, stop, reset }
}
