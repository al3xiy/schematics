import { z } from "zod"

import { streamNodeExplanation, streamReviewExplanation } from "@/lib/ai/explain"
import { consumeAiQuota, quotaMessage } from "@/lib/ai/quota"
import { getSessionUser } from "@/lib/auth/server"
import { Graph, ScaleTier } from "@/lib/graph/schema"

export const runtime = "nodejs"
export const maxDuration = 60

const findingSchema = z.object({
  id: z.string(),
  ruleId: z.string(),
  severity: z.enum(["info", "warning", "critical"]),
  nodeIds: z.array(z.string()),
  title: z.string(),
  why: z.string(),
  fix: z.string(),
})

const bodySchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("review"),
    graph: Graph,
    tier: ScaleTier,
    findings: z.array(findingSchema).max(100),
  }),
  z.object({
    mode: z.literal("node"),
    graph: Graph,
    tier: ScaleTier,
    nodeId: z.string(),
  }),
])

export async function POST(request: Request) {
  const user = await getSessionUser()
  if (!user) {
    return Response.json({ error: "Sign in to use AI explanations." }, { status: 401 })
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
    const data = parsed.data
    if (data.mode === "review") {
      return streamReviewExplanation(data.graph, data.tier, data.findings)
    }

    const nodeData = data as Extract<typeof data, { mode: "node" }>
    if (!nodeData.graph.nodes.some((node) => node.id === nodeData.nodeId)) {
      return Response.json(
        { error: "That component is no longer in the design." },
        { status: 400 },
      )
    }

    return streamNodeExplanation(nodeData.graph, nodeData.tier, nodeData.nodeId)
  } catch (error) {
    if (process.env.NODE_ENV !== "production") {
      console.error("AI explain failed", error instanceof Error ? error.name : "unknown")
    }
    return Response.json(
      { error: "Couldn't explain this design. Try again in a moment." },
      { status: 502 },
    )
  }
}
