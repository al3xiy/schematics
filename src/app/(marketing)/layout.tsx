import Link from "next/link"

import { SiteHeader } from "@/components/site-header"

// The header reads the session, so these pages are rendered per request.
export const dynamic = "force-dynamic"

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col bg-sheet">
      <SiteHeader />
      <div className="flex-1">{children}</div>
      <footer className="border-t border-rule">
        <div className="page-grid flex flex-col gap-2 py-8 md:flex-row md:items-baseline md:justify-between">
          <Link href="/" className="text-[13px] leading-5 text-ink">
            Schematics
          </Link>
          <p className="caption max-w-[52ch]">
            An AI architecture canvas. Describe it, draw it, check it, and share it.
          </p>
        </div>
      </footer>
    </div>
  )
}
