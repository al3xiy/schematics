import { describe, expect, it } from "vitest"

import { Graph } from "@/lib/graph/schema"

import {
  DiagramGenerationError,
  generateDiagram,
  type DiagramModel,
  type JsonCompletionInput,
  type TextCompletionInput,
} from "./generate"
import { DiagramSchema } from "./schema"
import {
  architectureDiagram,
  ENCRYPTION_PROMPT,
  ENCRYPTION_SYSTEM_DESIGN_PROMPT,
  encryptionDiagram,
} from "./test-fixtures"

function fakeModel(options: {
  emission?: unknown | unknown[]
  repair?: unknown | unknown[]
  editedDiagram?: unknown
}): DiagramModel & { calls: { json: JsonCompletionInput[]; text: TextCompletionInput[] } } {
  const calls = { json: [] as JsonCompletionInput[], text: [] as TextCompletionInput[] }
  let emissionIndex = 0
  let repairIndex = 0

  return {
    calls,
    async completeText(input) {
      calls.text.push(input)
      return [
        "1. Sender opens the Next.js app and signs in with Better Auth.",
        "2. The sender uploads an image, document or video to the Python API.",
        "3. The Python API encrypts it with AES-256-GCM.",
        "4. Ciphertext and expires_at metadata are stored in R2.",
        "5. A share link is generated and sent to the recipient.",
        "6. The recipient opens the link; if older than 24h, the link is expired (410).",
        "7. Otherwise the Python API fetches and decrypts the content for viewing or download.",
        "8. An hourly cleanup job deletes the R2 object, metadata and keys forever.",
      ].join("\n")
    },
    async completeJson(input) {
      calls.json.push(input)
      if (input.system.includes("Decide which diagram type")) {
        return {
          value: { type: "flowchart", reason: "User asked for a flow chart" },
          raw: JSON.stringify({ type: "flowchart", reason: "User asked for a flow chart" }),
        }
      }
      if (input.system.includes("You fix diagram JSON")) {
        const value = Array.isArray(options.repair)
          ? options.repair[repairIndex++]
          : options.repair
        return { value, raw: JSON.stringify(value ?? null) }
      }
      if (input.prompt.includes("<current_diagram>") && options.editedDiagram) {
        return {
          value: options.editedDiagram,
          raw: JSON.stringify(options.editedDiagram),
        }
      }
      const value = Array.isArray(options.emission)
        ? options.emission[emissionIndex++]
        : options.emission
      return { value, raw: JSON.stringify(value ?? null) }
    },
  }
}

describe("generateDiagram", () => {
  it("runs the acceptance prompt through classify, plan, validate and layout", async () => {
    const model = fakeModel({ emission: encryptionDiagram })
    const result = await generateDiagram(ENCRYPTION_PROMPT, { model })

    expect(result.classification.type).toBe("flowchart")
    expect(result.plan).toContain("hourly cleanup")
    expect(result.repairAttempted).toBe(false)
    expect(model.calls.text).toHaveLength(1)
    expect(model.calls.json).toHaveLength(1)

    const parsed = DiagramSchema.parse(result.diagram)
    expect(parsed.type).toBe("flowchart")
    expect(parsed.nodes.length).toBeGreaterThanOrEqual(10)
    expect(parsed.nodes.length).toBeLessThanOrEqual(12)

    const labels = parsed.nodes.map((node) => node.label)
    expect(labels).toEqual(
      expect.arrayContaining([
        "Sender opens app",
        "Sign in",
        "Upload image, doc or video",
        "Encrypt content",
        "Store ciphertext in R2",
        "Generate share link",
        "Recipient opens link",
        "Older than 24h?",
        "Fetch from R2 & decrypt",
        "View / download",
        "Link expired (410)",
        "Hourly cleanup job",
      ]),
    )
    expect(parsed.nodes.filter((node) => node.kind === "start")).toHaveLength(1)
    expect(parsed.nodes.some((node) => node.kind === "end")).toBe(true)
    expect(
      parsed.nodes.some(
        (node) =>
          node.kind === "step" &&
          /AES-256-GCM/.test(node.detail ?? "") &&
          /Python API/.test(node.detail ?? ""),
      ),
    ).toBe(true)
    expect(
      parsed.nodes.some(
        (node) =>
          node.kind === "store" &&
          /R2/.test(node.label) &&
          /expires_at/.test(node.detail ?? ""),
      ),
    ).toBe(true)
    expect(
      parsed.nodes.some(
        (node) =>
          node.kind === "failure" &&
          /Hourly cleanup job/.test(node.label) &&
          /R2/.test(node.detail ?? "") &&
          /metadata/.test(node.detail ?? "") &&
          /keys/.test(node.detail ?? ""),
      ),
    ).toBe(true)

    const decision = parsed.nodes.find((node) => node.kind === "decision")
    expect(decision).toBeDefined()
    const exits = parsed.edges.filter((edge) => edge.from === decision!.id)
    expect(exits.length).toBeGreaterThanOrEqual(2)
    expect(exits.map((edge) => edge.label)).toEqual(expect.arrayContaining(["Yes", "No"]))
    expect(
      parsed.edges.some(
        (edge) =>
          edge.from === "cleanup_job" &&
          edge.to === "link_expired" &&
          edge.style === "dashed",
      ),
    ).toBe(true)

    for (const node of parsed.nodes) {
      if (node.detail) {
        expect(node.detail.trim().toLowerCase()).not.toBe(
          node.label.trim().toLowerCase(),
        )
      }
    }

    expect(Graph.safeParse(result.graph).success).toBe(true)
    expect(result.graph.nodes.every((node) => node.position.x >= 0 && node.position.y >= 0)).toBe(
      true,
    )
    expect(result.graph.edges.every((edge) => (edge.routing?.length ?? 0) >= 2)).toBe(true)
    expect(result.title).toBe(encryptionDiagram.title)
  })

  it("repairs once when the emitted JSON fails graph validation", async () => {
    const invalid = {
      ...encryptionDiagram,
      edges: encryptionDiagram.edges.map((edge) =>
        edge.from === "expired_check" && edge.to === "link_expired"
          ? { ...edge, label: undefined }
          : edge,
      ),
    }
    const model = fakeModel({ emission: invalid, repair: encryptionDiagram })
    const result = await generateDiagram(ENCRYPTION_PROMPT, { model })

    expect(result.repairAttempted).toBe(true)
    expect(model.calls.json).toHaveLength(2)
    const repairPrompt = model.calls.json[1].prompt
    expect(repairPrompt).toContain("decision expired_check: every outgoing edge needs a label")
    expect(result.diagram.edges.some((edge) => edge.label === "Yes")).toBe(true)
  })

  it("returns a clear validation error when the repair attempt also fails", async () => {
    const invalid = {
      ...encryptionDiagram,
      nodes: encryptionDiagram.nodes.map((node) =>
        node.id === "sign_in" ? { ...node, detail: "Sign in" } : node,
      ),
    }
    const model = fakeModel({ emission: invalid, repair: invalid })
    await expect(generateDiagram(ENCRYPTION_PROMPT, { model })).rejects.toBeInstanceOf(
      DiagramGenerationError,
    )
    expect(model.calls.json).toHaveLength(2)
  })

  it("sends the existing diagram as context for follow-up edits", async () => {
    const first = await generateDiagram(ENCRYPTION_PROMPT, {
      model: fakeModel({ emission: encryptionDiagram }),
    })
    const edited = {
      ...encryptionDiagram,
      nodes: encryptionDiagram.nodes.map((node) =>
        node.id === "sign_in"
          ? { ...node, label: "Sign in with Better Auth" }
          : node,
      ),
    }
    const model = fakeModel({ emission: edited, editedDiagram: edited })
    const result = await generateDiagram("Rename the sign in step", {
      model,
      currentGraph: first.graph,
    })

    expect(model.calls.text[0].prompt).toContain("<current_diagram>")
    expect(model.calls.text[0].prompt).toContain("sender_opens")
    expect(model.calls.json[0].prompt).toContain("This is an edit")
    expect(result.diagram.nodes.find((node) => node.id === "sign_in")?.label).toBe(
      "Sign in with Better Auth",
    )
    expect(result.graph.nodes.find((node) => node.id === "sign_in")?.label).toBe(
      "Sign in with Better Auth",
    )
  })
})
describe("architecture generation", () => {
  it("runs the same prompt with system design as an architecture diagram", async () => {
    const model = fakeModel({ emission: architectureDiagram })
    const result = await generateDiagram(ENCRYPTION_SYSTEM_DESIGN_PROMPT, { model })

    expect(result.classification.type).toBe("architecture")
    expect(model.calls.text[0].prompt).toContain("ACTORS:")
    expect(model.calls.text[0].prompt).toContain("TIERS:")
    expect(model.calls.json[0].prompt).toContain('type is "architecture"')

    const parsed = DiagramSchema.parse(result.diagram)
    expect(parsed.type).toBe("architecture")
    expect(parsed.groups).toHaveLength(3)
    expect(parsed.nodes.filter((node) => node.kind === "actor")).toHaveLength(2)
    expect(parsed.nodes.length).toBeGreaterThanOrEqual(8)
    expect(parsed.nodes.length).toBeLessThanOrEqual(12)
    expect(parsed.edges.every((edge) => Boolean(edge.label))).toBe(true)
    const breakdownText = parsed.breakdown!.steps.join(" ").toLowerCase()
    for (const node of parsed.nodes) {
      expect(breakdownText).toContain(node.label.toLowerCase())
    }
    expect(
      parsed.edges.some(
        (edge) =>
          edge.style === "dashed" &&
          (edge.from === "cleanup_worker" || edge.from === "cleanup_job"),
      ),
    ).toBe(true)

    expect(Graph.safeParse(result.graph).success).toBe(true)
    expect(result.layout.mode).toBe("architecture")
    expect(result.layout.frame).toBeDefined()
    expect(result.layout.breakdown).toBeDefined()
    expect(result.graph.groups.some((group) => group.role === "frame")).toBe(true)
    expect(result.graph.annotations?.some((annotation) => annotation.kind === "breakdown")).toBe(
      true,
    )
    expect(result.warnings).toEqual([])
  })
})
