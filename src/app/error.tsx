"use client"

import Link from "next/link"
import { useEffect } from "react"

import { Button } from "@/components/ui/button"

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error("Page error", error.message)
  }, [error])

  return (
    <main className="page-grid flex min-h-svh flex-col justify-center gap-6 py-24">
      <div className="flex max-w-[52ch] flex-col gap-4">
        <p className="caption">Something went wrong</p>
        <h1>This sheet could not be drawn.</h1>
        <p className="text-graphite">
          The page stopped before it finished loading. Try again; if it keeps
          happening, the design may be in an unexpected state.
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Button onClick={reset}>Try again</Button>
        <Button asChild variant="outline">
          <Link href="/">Back to the landing page</Link>
        </Button>
      </div>
    </main>
  )
}
