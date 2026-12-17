import { and, eq, sql } from "drizzle-orm"

import { db } from "@/db"
import { aiUsage } from "@/db/schema"

export interface QuotaResult {
  allowed: boolean
  count: number
  limit: number
}

export function aiDailyLimit() {
  const parsed = Number.parseInt(process.env.AI_DAILY_LIMIT ?? "30", 10)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 30
}

export function todayUtc() {
  return new Date().toISOString().slice(0, 10)
}

export function quotaMessage(limit: number) {
  return `You've used today's ${limit} AI requests. The limit resets at midnight UTC.`
}

export async function readAiQuota(
  userId: string,
): Promise<{ count: number; limit: number }> {
  const limit = aiDailyLimit()
  const day = todayUtc()
  const [existing] = await db
    .select({ count: aiUsage.count })
    .from(aiUsage)
    .where(and(eq(aiUsage.userId, userId), eq(aiUsage.day, day)))
    .limit(1)
  return { count: existing?.count ?? 0, limit }
}

export async function consumeAiQuota(userId: string): Promise<QuotaResult> {
  const limit = aiDailyLimit()
  const day = todayUtc()

  const [existing] = await db
    .select({ count: aiUsage.count })
    .from(aiUsage)
    .where(and(eq(aiUsage.userId, userId), eq(aiUsage.day, day)))
    .limit(1)

  if ((existing?.count ?? 0) >= limit) {
    return { allowed: false, count: existing?.count ?? limit, limit }
  }

  const [updated] = await db
    .insert(aiUsage)
    .values({ userId, day, count: 1 })
    .onConflictDoUpdate({
      target: [aiUsage.userId, aiUsage.day],
      set: { count: sql`${aiUsage.count} + 1` },
    })
    .returning({ count: aiUsage.count })

  return { allowed: true, count: updated?.count ?? 1, limit }
}
