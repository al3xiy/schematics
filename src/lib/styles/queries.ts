import { and, desc, eq } from "drizzle-orm"

import { db } from "@/db"
import { customStyles } from "@/db/schema"

export async function listCustomStyles(ownerId: string) {
  return db
    .select()
    .from(customStyles)
    .where(eq(customStyles.ownerId, ownerId))
    .orderBy(desc(customStyles.updatedAt))
}

export async function getOwnedStyle(styleId: string, ownerId: string) {
  const [style] = await db
    .select()
    .from(customStyles)
    .where(and(eq(customStyles.id, styleId), eq(customStyles.ownerId, ownerId)))
    .limit(1)
  return style ?? null
}
