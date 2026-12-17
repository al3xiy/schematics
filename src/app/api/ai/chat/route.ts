import { z } from "zod"

import { generateArchitecture } from "@/lib/ai/generate"
import { quotaMessage, consumeAiQuota } from "@/lib/ai/quota"
import { getSessionUser } from "@/lib/auth/server"
import { Graph, ScaleTier } from "@/lib/graph/schema"

export const runtime = "nodejs"
export const maxDuration = 60

const bodySchema = z.object({
  prompt: z.string().trim().min(3, "Describe the system you want.").max(4000),
  tier: ScaleTier,
  currentGraph: Graph.optional(),
})

export async function POST(request: Request) {
  const user = await getSessionUser()
  if (!user) {
    return Response.json(
      { error: "Sign in to build an architecture with AI." },
      { status: 401 },
    )
  }

  let json: unknown
  try {
    json = await request.json()
  } catch {
    return Response.json({ error: "Invalid request." }, { status: 400 })
  }

  const parsed = bodySchema.safeParse(json)
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request." },
      { status: 400 },
    )
  }

  const quota = await consumeAiQuota(user.id)
  if (!quota.allowed) {
    return Response.json({ error: quotaMessage(quota.limit) }, { status: 429 })
  }

  try {
    const result = await generateArchitecture(parsed.data.prompt, parsed.data.tier, {
      currentGraph: parsed.data.currentGraph,
    })
    return Response.json({
      graph: result.graph,
      title: result.title,
      summary: result.summary,
      quota: { used: quota.count, limit: quota.limit },
    })
  } catch (error) {
    const isTimeout =
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError")
    if (process.env.NODE_ENV !== "production") {
      const details = error as {
        name?: string
        message?: string
        responseBody?: string
        statusCode?: number
      }
      console.error(
        "AI chat failed",
        details.name,
        details.statusCode,
        details.message,
        String(details.responseBody ?? "").slice(0, 2000),
      )
    }
    return Response.json(
      {
        error: isTimeout
          ? "The model took longer than 60 seconds. Try again with a shorter prompt."
          : "Couldn't update the architecture. Try again in a moment.",
      },
      { status: isTimeout ? 504 : 502 },
    )
  }
}
