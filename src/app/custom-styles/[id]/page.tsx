import type { Metadata } from "next"
import { notFound, redirect } from "next/navigation"
import { z } from "zod"

import { AppSidebar } from "@/components/dashboard/app-sidebar"
import { StyleEditor } from "@/components/custom-styles/style-editor"
import { getSessionUser } from "@/lib/auth/server"
import { getOwnedStyle } from "@/lib/styles/queries"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Edit style",
}

interface EditStylePageProps {
  params: Promise<{ id: string }>
}

const idSchema = z.string().uuid()

export default async function EditStylePage({ params }: EditStylePageProps) {
  const [{ id }, user] = await Promise.all([params, getSessionUser()])
  if (!user) redirect("/sign-in")
  if (!idSchema.safeParse(id).success) notFound()

  const row = await getOwnedStyle(id, user.id)
  if (!row) notFound()

  const style = {
    id: row.id,
    name: row.name,
    palette: row.palette,
    typography: row.typography,
    defaults: row.defaults,
    sourceName: row.sourceName,
    updatedAt: row.updatedAt.toISOString(),
  }

  return (
    <div className="flex min-h-svh bg-sheet">
      <AppSidebar user={{ name: user.name, email: user.email, role: user.role }} />
      <main className="flex min-h-svh min-w-0 flex-1 flex-col">
        <StyleEditor style={style} />
      </main>
    </div>
  )
}
