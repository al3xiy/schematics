import { createElement } from "react"

import { renderToBuffer } from "@react-pdf/renderer"
import { z } from "zod"

import { SchematicsPdf } from "@/components/pdf/document"
import { getSessionUser } from "@/lib/auth/server"
import {
  designGraph,
  designTier,
  getCachedAnalysis,
  getOwnedDesign,
  getPublicDesign,
} from "@/lib/designs/queries"
import { hashGraph } from "@/lib/graph/hash"
import { runRules } from "@/lib/rules"
import { slugify } from "@/lib/utils"

export const runtime = "nodejs"
export const maxDuration = 60

const idSchema = z.string().uuid()

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params
  if (!idSchema.safeParse(id).success) {
    return Response.json({ error: "Design not found." }, { status: 404 })
  }

  const [user, publicDesign] = await Promise.all([
    getSessionUser(),
    getPublicDesign(id),
  ])
  const design = user ? await getOwnedDesign(id, user.id) : null
  const resolved = design ?? publicDesign

  if (!resolved) {
    return Response.json({ error: "Design not found." }, { status: 404 })
  }

  try {
    const graph = designGraph(resolved.graph)
    const tier = designTier(resolved.scaleTier)
    const graphHash = await hashGraph(graph)
    const [findings, analysis] = await Promise.all([
      Promise.resolve(runRules(graph, tier)),
      getCachedAnalysis(resolved.id, graphHash),
    ])

    const buffer = await renderToBuffer(
      createElement(SchematicsPdf, {
        title: resolved.title,
        description: resolved.description,
        tier,
        revision: resolved.revision,
        updatedAt: resolved.updatedAt,
        author: design && user ? user.name : "Shared",
        graph,
        findings,
        analysis,
      }),
    )

    const filename = `${slugify(resolved.title)}-schematics.pdf`

    return new Response(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Content-Length": String(buffer.byteLength),
        "Cache-Control": "private, no-store",
      },
    })
  } catch (error) {
    console.error(
      "PDF export failed",
      error instanceof Error ? error.message : "unknown error",
    )
    return Response.json(
      { error: "Couldn't build the PDF. Try again." },
      { status: 500 },
    )
  }
}
