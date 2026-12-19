import { z } from "zod"

import { generateArchitecture } from "@/lib/ai/generate"
import { DiagramGenerationError } from "@/lib/diagram/generate"
import { consumeAiQuota } from "@/lib/ai/quota"
import { getSessionUser } from "@/lib/auth/server"
import { Graph, ScaleTier } from "@/lib/graph/schema"

export const runtime = "nodejs"
export const maxDuration = 120

const bodySchema = z.object({
  prompt: z.string().trim().min(3, "Describe the system you want."),
  tier: ScaleTier,
  currentGraph: Graph.optional(),
  currentTitle: z.string().max(120).optional(),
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

  try {
    const result = await generateArchitecture(parsed.data.prompt, parsed.data.tier, {
      currentGraph: parsed.data.currentGraph,
      currentTitle: parsed.data.currentTitle,
    })
    return Response.json({
      graph: result.graph,
      title: result.title,
      summary: result.summary,
      assumptions: result.assumptions,
      warnings: result.warnings,
      quota: { used: quota.count },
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
        issues?: string[]
      }
      console.error(
        "AI chat failed",
        details.name,
        details.statusCode,
        details.message,
        Array.isArray(details.issues) ? details.issues.slice(0, 10) : undefined,
        String(details.responseBody ?? "").slice(0, 2000),
      )
    }
    if (error instanceof DiagramGenerationError) {
      return Response.json(
        {
          error:
            "The model returned a diagram that still failed validation. Try rewording the request.",
        },
        { status: 422 },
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
