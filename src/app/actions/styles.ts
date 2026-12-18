"use server"

import { and, eq } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import { z } from "zod"

import { db } from "@/db"
import { customStyles } from "@/db/schema"
import { getSessionUser } from "@/lib/auth/server"

const paletteSchema = z.object({
  background: z.string().min(3).max(40),
  surface: z.string().min(3).max(40),
  ink: z.string().min(3).max(40),
  accent: z.string().min(3).max(40),
  node: z.string().min(3).max(40),
  edge: z.string().min(3).max(40),
})

const typographySchema = z.object({
  fontFamily: z.string().min(2).max(80),
  fontWeight: z.coerce.number().int().min(200).max(700),
})

const defaultsSchema = z.object({
  nodeRadius: z.coerce.number().min(0).max(32),
  strokeWidth: z.coerce.number().min(0.5).max(6),
  styleMode: z.enum(["plain", "shadow", "outline"]),
})

const createStyleSchema = z.object({
  name: z.string().trim().min(1).max(80),
  palette: paletteSchema,
  typography: typographySchema,
  defaults: defaultsSchema,
  sourceName: z.string().trim().max(180).optional(),
})

const updateStyleSchema = createStyleSchema.extend({
  styleId: z.string().uuid(),
})

const styleIdSchema = z.object({ styleId: z.string().uuid() })

export type StyleActionResult<T> = { ok: true; data: T } | { ok: false; error: string }

export async function createCustomStyle(input: {
  name: string
  palette: z.infer<typeof paletteSchema>
  typography: z.infer<typeof typographySchema>
  defaults: z.infer<typeof defaultsSchema>
  sourceName?: string
}): Promise<StyleActionResult<{ id: string }>> {
  const user = await getSessionUser()
  if (!user) return { ok: false, error: "Sign in to create a style." }

  const parsed = createStyleSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid style." }
  }

  try {
    const [created] = await db
      .insert(customStyles)
      .values({
        ownerId: user.id,
        name: parsed.data.name,
        palette: parsed.data.palette,
        typography: parsed.data.typography,
        defaults: parsed.data.defaults,
        sourceName: parsed.data.sourceName,
      })
      .returning({ id: customStyles.id })
    revalidatePath("/custom-styles")
    revalidatePath("/dashboard")
    return { ok: true, data: { id: created.id } }
  } catch {
    return { ok: false, error: "Couldn't save the style. Try again." }
  }
}

export async function updateCustomStyle(input: {
  styleId: string
  name: string
  palette: z.infer<typeof paletteSchema>
  typography: z.infer<typeof typographySchema>
  defaults: z.infer<typeof defaultsSchema>
  sourceName?: string
}): Promise<StyleActionResult<{ id: string }>> {
  const user = await getSessionUser()
  if (!user) return { ok: false, error: "Sign in to edit a style." }

  const parsed = updateStyleSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid style." }
  }

  try {
    const [updated] = await db
      .update(customStyles)
      .set({
        name: parsed.data.name,
        palette: parsed.data.palette,
        typography: parsed.data.typography,
        defaults: parsed.data.defaults,
        sourceName: parsed.data.sourceName,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(customStyles.id, parsed.data.styleId),
          eq(customStyles.ownerId, user.id),
        ),
      )
      .returning({ id: customStyles.id })

    if (!updated) return { ok: false, error: "Style not found." }
    revalidatePath("/custom-styles")
    revalidatePath(`/custom-styles/${updated.id}`)
    return { ok: true, data: { id: updated.id } }
  } catch {
    return { ok: false, error: "Couldn't save the style. Try again." }
  }
}

export async function deleteCustomStyle(input: {
  styleId: string
}): Promise<StyleActionResult<{ id: string }>> {
  const user = await getSessionUser()
  if (!user) return { ok: false, error: "Sign in to delete a style." }

  const parsed = styleIdSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: "Invalid request." }

  try {
    const [deleted] = await db
      .delete(customStyles)
      .where(
        and(
          eq(customStyles.id, parsed.data.styleId),
          eq(customStyles.ownerId, user.id),
        ),
      )
      .returning({ id: customStyles.id })
    if (!deleted) return { ok: false, error: "Style not found." }
    revalidatePath("/custom-styles")
    return { ok: true, data: { id: deleted.id } }
  } catch {
    return { ok: false, error: "Couldn't delete the style. Try again." }
  }
}
