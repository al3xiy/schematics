import Link from "next/link"

import { Button } from "@/components/ui/button"

export default function NotFound() {
  return (
    <main className="page-grid flex min-h-svh flex-col justify-center gap-6 py-24">
      <div className="flex max-w-[52ch] flex-col gap-4">
        <p className="caption">Not found</p>
        <h1>This page is not on the sheet.</h1>
        <p className="text-graphite">
          The design may be private, deleted, or the link may have a typo. Ask the
          owner to share it again, or start a new board.
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Button asChild>
          <Link href="/design/new">Open the board</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/">Back to the landing page</Link>
        </Button>
      </div>
    </main>
  )
}
