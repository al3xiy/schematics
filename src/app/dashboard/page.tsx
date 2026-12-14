import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"

import { signOutAction } from "@/app/actions/auth"
import { DesignsTable, type DesignRowData } from "@/components/dashboard/designs-table"
import { SiteHeader } from "@/components/site-header"
import { Button } from "@/components/ui/button"
import { listDesigns, designGraph, designTier } from "@/lib/designs/queries"
import { getSessionUser } from "@/lib/auth/server"
import { SCALE_TIER_LABELS } from "@/lib/graph/schema"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Dashboard",
}

export default async function DashboardPage() {
  const user = await getSessionUser()
  if (!user) redirect("/sign-in")

  const rows = await listDesigns(user.id)
  const designs: DesignRowData[] = rows.map((design) => {
    const graph = designGraph(design.graph)
    return {
      id: design.id,
      title: design.title,
      scaleTier: design.scaleTier,
      scaleTierLabel: SCALE_TIER_LABELS[designTier(design.scaleTier)],
      isPublic: design.isPublic,
      revision: design.revision,
      updatedAt: design.updatedAt.toISOString(),
      nodeCount: graph.nodes.length,
    }
  })

  return (
    <div className="flex min-h-svh flex-col bg-sheet">
      <SiteHeader />

      <main className="page-grid flex-1 py-12">
        <div className="flex flex-col justify-between gap-6 border-b border-rule pb-8 md:flex-row md:items-end">
          <div className="flex flex-col gap-2">
            <h1>Your designs</h1>
            <p className="max-w-[52ch] text-graphite">
              Every saved board keeps its revisions here. Open one to edit, duplicate
              it as a starting point, or share a read-only link.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <form action={signOutAction}>
              <Button type="submit" variant="ghost" size="sm">
                Sign out
              </Button>
            </form>
            <Button asChild>
              <Link href="/design/new">Open the board</Link>
            </Button>
          </div>
        </div>

        {designs.length === 0 ? (
          <section className="flex flex-col items-start gap-4 py-16">
            <h2 className="h3">No designs yet.</h2>
            <p className="max-w-[46ch] text-graphite">
              Start on a blank sheet, or open a template and change it. Nothing is
              saved until you press Save.
            </p>
            <Button asChild>
              <Link href="/design/new">Open the board</Link>
            </Button>
          </section>
        ) : (
          <section className="pt-2">
            <DesignsTable designs={designs} />
          </section>
        )}
      </main>

      <footer className="border-t border-rule">
        <div className="page-grid flex flex-col gap-2 py-8 md:flex-row md:items-baseline md:justify-between">
          <Link href="/" className="text-[13px] leading-5 text-ink">
            Schematics
          </Link>
          <p className="caption">
            A drafting sheet for software architecture. Drawn by you, checked by rules.
          </p>
        </div>
      </footer>
    </div>
  )
}
