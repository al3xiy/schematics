import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { z } from "zod"

import { EditorShell } from "@/components/editor/editor-shell"
import { getSessionUser } from "@/lib/auth/server"
import { designGraph, designTier, getPublicDesign } from "@/lib/designs/queries"
import { SCALE_TIER_LABELS } from "@/lib/graph/schema"

export const dynamic = "force-dynamic"

interface SharedDesignPageProps {
  params: Promise<{ id: string }>
}

const idSchema = z.string().uuid()

export async function generateMetadata({
  params,
}: SharedDesignPageProps): Promise<Metadata> {
  const { id } = await params
  if (!idSchema.safeParse(id).success) return { title: "Design not found" }

  const design = await getPublicDesign(id)
  if (!design) return { title: "Design not found" }

  const tier = SCALE_TIER_LABELS[designTier(design.scaleTier)]
  const description =
    design.description ?? `A ${tier.toLowerCase()} architecture drawn in Schematics.`

  return {
    title: design.title,
    description,
    openGraph: {
      title: design.title,
      description,
      type: "article",
      siteName: "Schematics",
    },
    twitter: {
      card: "summary",
      title: design.title,
      description,
    },
  }
}

export default async function SharedDesignPage({ params }: SharedDesignPageProps) {
  const [{ id }, user] = await Promise.all([params, getSessionUser()])
  if (!idSchema.safeParse(id).success) notFound()

  const design = await getPublicDesign(id)
  if (!design) notFound()

  return (
    <EditorShell
      designId={design.id}
      initialTitle={design.title}
      initialGraph={designGraph(design.graph)}
      initialTier={designTier(design.scaleTier)}
      initialRevision={design.revision}
      initialUpdatedAt={design.updatedAt.toISOString()}
      isAuthenticated={Boolean(user)}
      authorName="Shared"
      initialIsPublic
      viewer
    />
  )
}
