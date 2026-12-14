import type { Metadata } from "next"
import { EditorShell } from "@/components/editor/editor-shell"
import { getSessionUser } from "@/lib/auth/server"
import { emptyGraph } from "@/lib/graph/schema"
import { getTemplate } from "@/lib/templates"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "New design",
}

interface NewDesignPageProps {
  searchParams: Promise<{ template?: string }>
}

export default async function NewDesignPage({ searchParams }: NewDesignPageProps) {
  const [{ template: templateSlug }, user] = await Promise.all([
    searchParams,
    getSessionUser(),
  ])
  const template = getTemplate(templateSlug)

  return (
    <EditorShell
      initialTitle={template?.title ?? "Untitled design"}
      initialGraph={template?.graph ?? emptyGraph()}
      initialTier={template?.tier ?? "prototype"}
      initialRevision={0}
      initialUpdatedAt={new Date().toISOString()}
      isAuthenticated={Boolean(user)}
      authorName={user?.name ?? "Guest"}
      loadDraft={!template}
      persistGuestDraft={!user}
    />
  )
}
