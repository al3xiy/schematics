import { and, desc, eq } from "drizzle-orm"

import { db } from "@/db"
import { aiAnalyses, designs } from "@/db/schema"
import { Graph, ScaleTier } from "@/lib/graph/schema"

export async function listDesigns(ownerId: string) {
  return db
    .select({
      id: designs.id,
      title: designs.title,
      description: designs.description,
      scaleTier: designs.scaleTier,
      isPublic: designs.isPublic,
      revision: designs.revision,
      graph: designs.graph,
      createdAt: designs.createdAt,
      updatedAt: designs.updatedAt,
    })
    .from(designs)
    .where(eq(designs.ownerId, ownerId))
    .orderBy(desc(designs.updatedAt))
}

export async function getOwnedDesign(designId: string, ownerId: string) {
  const [design] = await db
    .select()
    .from(designs)
    .where(and(eq(designs.id, designId), eq(designs.ownerId, ownerId)))
    .limit(1)
  return design ?? null
}

export async function getPublicDesign(designId: string) {
  const [design] = await db
    .select({
      id: designs.id,
      title: designs.title,
      description: designs.description,
      scaleTier: designs.scaleTier,
      graph: designs.graph,
      revision: designs.revision,
      updatedAt: designs.updatedAt,
    })
    .from(designs)
    .where(and(eq(designs.id, designId), eq(designs.isPublic, true)))
    .limit(1)
  return design ?? null
}

export async function getCachedAnalysis(designId: string, graphHash: string) {
  const [analysis] = await db
    .select({ markdown: aiAnalyses.markdown })
    .from(aiAnalyses)
    .where(and(eq(aiAnalyses.designId, designId), eq(aiAnalyses.graphHash, graphHash)))
    .limit(1)
  return analysis?.markdown ?? null
}

export function designTier(value: string): ScaleTier {
  if (value === "prototype" || value === "10k" || value === "1m" || value === "100m") {
    return value
  }
  return "prototype"
}

export function designGraph(value: unknown): Graph {
  const parsed = Graph.safeParse(value)
  if (!parsed.success) {
    return { schemaVersion: 1, nodes: [], groups: [], edges: [] }
  }
  return parsed.data
}
