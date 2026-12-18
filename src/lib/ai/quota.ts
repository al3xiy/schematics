import { and, eq, sql } from "drizzle-orm"

import { db } from "@/db"
import { aiUsage } from "@/db/schema"

export interface UsageResult {
  count: number
}

export function todayUtc() {
  return new Date().toISOString().slice(0, 10)
}

/** Reads today's AI request count for the settings and chat usage indicators. */
export async function readAiQuota(userId: string): Promise<UsageResult> {
  const day = todayUtc()
  const [existing] = await db
    .select({ count: aiUsage.count })
    .from(aiUsage)
    .where(and(eq(aiUsage.userId, userId), eq(aiUsage.day, day)))
    .limit(1)
  return { count: existing?.count ?? 0 }
}

/** Records an AI request. There is intentionally no app-side limit. */
export async function consumeAiQuota(userId: string): Promise<UsageResult> {
  const day = todayUtc()
  const [updated] = await db
    .insert(aiUsage)
    .values({ userId, day, count: 1 })
    .onConflictDoUpdate({
      target: [aiUsage.userId, aiUsage.day],
      set: { count: sql`${aiUsage.count} + 1` },
    })
    .returning({ count: aiUsage.count })

  return { count: updated?.count ?? 1 }
}

export async function readAiUsageHistory(userId: string, take = 30) {
  return db
    .select({ day: aiUsage.day, count: aiUsage.count })
    .from(aiUsage)
    .where(eq(aiUsage.userId, userId))
    .orderBy(sql`${aiUsage.day} desc`)
    .limit(take)
}
