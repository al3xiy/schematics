import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { AppSidebar } from "@/components/dashboard/app-sidebar"
import { DashboardView, type DesignRowData } from "@/components/dashboard/dashboard-view"
import { getSessionUser } from "@/lib/auth/server"
import { designGraph, designTier, listDesigns } from "@/lib/designs/queries"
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
      createdAt: design.createdAt.toISOString(),
      updatedAt: design.updatedAt.toISOString(),
      nodeCount: graph.nodes.length,
    }
  })

  return (
    <div className="flex min-h-svh bg-sheet">
      <AppSidebar user={{ name: user.name, email: user.email, role: user.role }} />
      <main className="flex min-h-svh min-w-0 flex-1 flex-col">
        <DashboardView designs={designs} userName={user.name} />
      </main>
    </div>
  )
}
