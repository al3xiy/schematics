"use server"

import { and, desc, eq, inArray } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import { z } from "zod"

import { db } from "@/db"
import { aiAnalyses, designVersions, designs } from "@/db/schema"
import { getSessionUser } from "@/lib/auth/server"
import { Graph, ScaleTier } from "@/lib/graph/schema"

const MAX_VERSIONS = 30

const graphSchema = Graph

const createDesignSchema = z.object({
  title: z.string().trim().min(1).max(120).default("Untitled design"),
  description: z.string().trim().max(500).optional(),
  scaleTier: ScaleTier.default("prototype"),
  graph: graphSchema,
})

const updateDesignSchema = z.object({
  designId: z.string().uuid(),
  title: z.string().trim().min(1).max(120),
  scaleTier: ScaleTier,
  graph: graphSchema,
  snapshot: z.boolean().optional(),
})

const saveVersionSchema = z.object({
  designId: z.string().uuid(),
  note: z.string().trim().max(200).optional(),
})

const togglePublicSchema = z.object({
  designId: z.string().uuid(),
  isPublic: z.boolean(),
})

const designIdSchema = z.object({ designId: z.string().uuid() })

const saveAnalysisSchema = z.object({
  designId: z.string().uuid(),
  graphHash: z.string().min(16).max(128),
  markdown: z.string().min(1).max(100_000),
})

export type ActionResult<T> = { ok: true; data: T } | { ok: false; error: string }

function unauthorized<T>(): ActionResult<T> {
  return { ok: false, error: "Sign in to save designs." }
}

async function ownerDesign(designId: string, ownerId: string) {
  const [design] = await db
    .select()
    .from(designs)
    .where(and(eq(designs.id, designId), eq(designs.ownerId, ownerId)))
    .limit(1)
  return design ?? null
}

async function trimVersions(designId: string) {
  const stale = await db
    .select({ id: designVersions.id })
    .from(designVersions)
    .where(eq(designVersions.designId, designId))
    .orderBy(desc(designVersions.createdAt))
    .offset(MAX_VERSIONS)

  if (stale.length > 0) {
    await db.delete(designVersions).where(
      inArray(
        designVersions.id,
        stale.map((version) => version.id),
      ),
    )
  }
}

export async function createDesign(input: {
  title: string
  description?: string
  scaleTier: ScaleTier
  graph: Graph
}): Promise<ActionResult<{ id: string }>> {
  const user = await getSessionUser()
  if (!user) return unauthorized()

  const parsed = createDesignSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid design." }
  }

  try {
    const [created] = await db
      .insert(designs)
      .values({
        ownerId: user.id,
        title: parsed.data.title,
        description: parsed.data.description,
        scaleTier: parsed.data.scaleTier,
        graph: parsed.data.graph,
        schemaVersion: parsed.data.graph.schemaVersion,
      })
      .returning({ id: designs.id })

    revalidatePath("/dashboard")
    return { ok: true, data: { id: created.id } }
  } catch {
    return { ok: false, error: "Couldn't save the design. Try again." }
  }
}

export async function updateDesign(input: {
  designId: string
  title: string
  scaleTier: ScaleTier
  graph: Graph
  snapshot?: boolean
}): Promise<ActionResult<{ revision: number; updatedAt: string }>> {
  const user = await getSessionUser()
  if (!user) return unauthorized()

  const parsed = updateDesignSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid design." }
  }

  const existing = await ownerDesign(parsed.data.designId, user.id)
  if (!existing) return { ok: false, error: "Design not found." }

  const now = new Date()
  const revision = parsed.data.snapshot ? existing.revision + 1 : existing.revision

  try {
    if (parsed.data.snapshot) {
      await db.batch([
        db
          .update(designs)
          .set({
            title: parsed.data.title,
            scaleTier: parsed.data.scaleTier,
            graph: parsed.data.graph,
            schemaVersion: parsed.data.graph.schemaVersion,
            revision,
            updatedAt: now,
          })
          .where(eq(designs.id, existing.id)),
        db.insert(designVersions).values({
          designId: existing.id,
          revision,
          graph: parsed.data.graph,
          note: "Autosave snapshot",
        }),
      ])
      await trimVersions(existing.id)
    } else {
      await db
        .update(designs)
        .set({
          title: parsed.data.title,
          scaleTier: parsed.data.scaleTier,
          graph: parsed.data.graph,
          schemaVersion: parsed.data.graph.schemaVersion,
          updatedAt: now,
        })
        .where(eq(designs.id, existing.id))
    }

    revalidatePath("/dashboard")
    revalidatePath(`/design/${existing.id}`)

    return { ok: true, data: { revision, updatedAt: now.toISOString() } }
  } catch {
    return {
      ok: false,
      error: "Couldn't save. Check your connection and try again.",
    }
  }
}

export async function saveVersion(input: {
  designId: string
  note?: string
}): Promise<ActionResult<{ revision: number; updatedAt: string }>> {
  const user = await getSessionUser()
  if (!user) return unauthorized()

  const parsed = saveVersionSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid version." }
  }

  const existing = await ownerDesign(parsed.data.designId, user.id)
  if (!existing) return { ok: false, error: "Design not found." }

  const now = new Date()
  const revision = existing.revision + 1

  try {
    await db.batch([
      db
        .update(designs)
        .set({ revision, updatedAt: now })
        .where(eq(designs.id, existing.id)),
      db.insert(designVersions).values({
        designId: existing.id,
        revision,
        graph: existing.graph,
        note: parsed.data.note || "Saved version",
      }),
    ])
    await trimVersions(existing.id)

    revalidatePath("/dashboard")
    revalidatePath(`/design/${existing.id}`)
    return { ok: true, data: { revision, updatedAt: now.toISOString() } }
  } catch {
    return { ok: false, error: "Couldn't save a version. Try again." }
  }
}

export async function togglePublic(input: {
  designId: string
  isPublic: boolean
}): Promise<ActionResult<{ isPublic: boolean }>> {
  const user = await getSessionUser()
  if (!user) return unauthorized()

  const parsed = togglePublicSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: "Invalid request." }

  const existing = await ownerDesign(parsed.data.designId, user.id)
  if (!existing) return { ok: false, error: "Design not found." }

  try {
    await db
      .update(designs)
      .set({ isPublic: parsed.data.isPublic, updatedAt: new Date() })
      .where(eq(designs.id, existing.id))

    revalidatePath(`/design/${existing.id}`)
    revalidatePath(`/d/${existing.id}`)
    revalidatePath("/dashboard")
    return { ok: true, data: { isPublic: parsed.data.isPublic } }
  } catch {
    return { ok: false, error: "Couldn't change sharing. Try again." }
  }
}

export async function duplicateDesign(input: {
  designId: string
}): Promise<ActionResult<{ id: string }>> {
  const user = await getSessionUser()
  if (!user) return unauthorized()

  const parsed = designIdSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: "Invalid request." }

  const existing = await ownerDesign(parsed.data.designId, user.id)
  if (!existing) return { ok: false, error: "Design not found." }

  try {
    const [created] = await db
      .insert(designs)
      .values({
        ownerId: user.id,
        title: `${existing.title} copy`.slice(0, 120),
        description: existing.description,
        scaleTier: existing.scaleTier,
        graph: existing.graph,
        schemaVersion: existing.schemaVersion,
        isPublic: false,
        revision: 0,
      })
      .returning({ id: designs.id })

    revalidatePath("/dashboard")
    return { ok: true, data: { id: created.id } }
  } catch {
    return { ok: false, error: "Couldn't duplicate the design. Try again." }
  }
}

export async function deleteDesign(input: {
  designId: string
}): Promise<ActionResult<{ id: string }>> {
  const user = await getSessionUser()
  if (!user) return unauthorized()

  const parsed = designIdSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: "Invalid request." }

  const existing = await ownerDesign(parsed.data.designId, user.id)
  if (!existing) return { ok: false, error: "Design not found." }

  try {
    await db.delete(designs).where(eq(designs.id, existing.id))
    revalidatePath("/dashboard")
    return { ok: true, data: { id: existing.id } }
  } catch {
    return { ok: false, error: "Couldn't delete the design. Try again." }
  }
}

export async function saveAnalysis(input: {
  designId: string
  graphHash: string
  markdown: string
}): Promise<ActionResult<{ saved: boolean }>> {
  const user = await getSessionUser()
  if (!user) return unauthorized()

  const parsed = saveAnalysisSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: "Invalid analysis." }

  const existing = await ownerDesign(parsed.data.designId, user.id)
  if (!existing) return { ok: false, error: "Design not found." }

  try {
    await db
      .delete(aiAnalyses)
      .where(
        and(
          eq(aiAnalyses.designId, existing.id),
          eq(aiAnalyses.graphHash, parsed.data.graphHash),
        ),
      )
    await db.insert(aiAnalyses).values({
      designId: existing.id,
      graphHash: parsed.data.graphHash,
      markdown: parsed.data.markdown,
    })
    return { ok: true, data: { saved: true } }
  } catch {
    return { ok: false, error: "Couldn't cache the analysis." }
  }
}
