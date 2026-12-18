import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { AppSidebar } from "@/components/dashboard/app-sidebar"
import { StyleGenerator } from "@/components/custom-styles/style-generator"
import { getSessionUser } from "@/lib/auth/server"
import { listCustomStyles } from "@/lib/styles/queries"
import type { CustomStyleData } from "@/lib/styles/defaults"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Custom Styles",
}

export default async function CustomStylesPage() {
  const user = await getSessionUser()
  if (!user) redirect("/sign-in")

  const rows = await listCustomStyles(user.id)
  const styles: CustomStyleData[] = rows.map((row) => ({
    id: row.id,
    name: row.name,
    palette: row.palette,
    typography: row.typography,
    defaults: row.defaults,
    sourceName: row.sourceName,
    updatedAt: row.updatedAt.toISOString(),
  }))

  return (
    <div className="flex min-h-svh bg-sheet">
      <AppSidebar user={{ name: user.name, email: user.email, role: user.role }} />
      <main className="flex min-h-svh min-w-0 flex-1 flex-col">
        <StyleGenerator userName={user.name} existingStyles={styles} />
      </main>
    </div>
  )
}
