import Link from "next/link"

import { Icon } from "@/components/icon"
import { Button } from "@/components/ui/button"
import { getSessionUser } from "@/lib/auth/server"
import { ChevronRight } from "lucide-react"

export async function SiteHeader() {
  const user = await getSessionUser()

  return (
    <header className="border-b border-rule bg-sheet">
      <div className="page-grid flex h-16 items-center justify-between">
        <Link
          href={user ? "/dashboard" : "/"}
          className="text-[17px] leading-6 font-normal tracking-[0.01em] text-ink"
        >
          Schematics
        </Link>
        <nav className="flex items-center gap-6" aria-label="Primary">
          {user ? (
            <>
              <Link
                href="/settings"
                className="ui-small text-graphite transition-colors hover:text-ink"
              >
                Settings
              </Link>
              <Button asChild variant="outline" size="sm">
                <Link href="/dashboard">
                  Dashboard
                  <Icon icon={ChevronRight} />
                </Link>
              </Button>
            </>
          ) : (
            <Button asChild variant="outline" size="sm">
              <Link href="/sign-in">Sign in</Link>
            </Button>
          )}
        </nav>
      </div>
    </header>
  )
}
