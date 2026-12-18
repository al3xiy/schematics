import type { Metadata } from "next"
import { EditorShell } from "@/components/editor/editor-shell"
import { getSessionUser } from "@/lib/auth/server"
import { buildDiagramCodePreset, getCatalogExample } from "@/lib/diagrams/presets"
import { emptyGraph, type Graph, type ScaleTier } from "@/lib/graph/schema"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "New design",
}

const CODE_PRESET_IDS = [
  "flowchart",
  "cloud-architecture",
  "bpmn",
  "entity-relationship",
  "sequence",
  "freeform",
] as const

type CodePresetId = (typeof CODE_PRESET_IDS)[number]

function isCodePresetId(value: string): value is CodePresetId {
  return (CODE_PRESET_IDS as readonly string[]).includes(value)
}

interface NewDesignPageProps {
  searchParams: Promise<{ preset?: string }>
}

export default async function NewDesignPage({ searchParams }: NewDesignPageProps) {
  const [{ preset: presetId }, user] = await Promise.all([
    searchParams,
    getSessionUser(),
  ])
  const catalogExample = presetId ? getCatalogExample(presetId) : undefined
  const codePreset =
    presetId && isCodePresetId(presetId)
      ? buildDiagramCodePreset(presetId)
      : undefined
  const selected = catalogExample ?? codePreset
  let initialGraph: Graph = emptyGraph()
  let initialTier: ScaleTier = "prototype"
  if (selected) {
    initialGraph = selected.build()
    initialTier = selected.tier
  }

  return (
    <EditorShell
      initialTitle={selected?.title ?? "Untitled File"}
      initialGraph={initialGraph}
      initialTier={initialTier}
      initialRevision={0}
      initialUpdatedAt={new Date().toISOString()}
      isAuthenticated={Boolean(user)}
      authorName={user?.name ?? "Guest"}
    />
  )
}
