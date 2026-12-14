import type { Metadata } from "next"
import { notFound, redirect } from "next/navigation"
import { z } from "zod"

import { EditorShell } from "@/components/editor/editor-shell"
import { getSessionUser } from "@/lib/auth/server"
import { designGraph, designTier, getOwnedDesign } from "@/lib/designs/queries"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Design",
}

interface DesignPageProps {
  params: Promise<{ id: string }>
}

const idSchema = z.string().uuid()

export default async function DesignPage({ params }: DesignPageProps) {
  const [{ id }, user] = await Promise.all([params, getSessionUser()])
  if (!user) redirect("/sign-in")
  if (!idSchema.safeParse(id).success) notFound()

  const design = await getOwnedDesign(id, user.id)
  if (!design) notFound()

  return (
    <EditorShell
      designId={design.id}
      initialTitle={design.title}
      initialGraph={designGraph(design.graph)}
      initialTier={designTier(design.scaleTier)}
      initialRevision={design.revision}
      initialUpdatedAt={design.updatedAt.toISOString()}
      isAuthenticated
      authorName={user.name}
      initialIsPublic={design.isPublic}
    />
  )
}
