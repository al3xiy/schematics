import { describe, expect, it } from "vitest"

import {
  classifyByRules,
  classifyDiagram,
  type DiagramModel,
} from "./generate"
import {
  ENCRYPTION_PROMPT,
  ENCRYPTION_SYSTEM_DESIGN_PROMPT,
} from "./test-fixtures"

const failingModel: DiagramModel = {
  async completeText() {
    throw new Error("Classifier should have resolved this request by rules.")
  },
  async completeJson() {
    throw new Error("Classifier should have resolved this request by rules.")
  },
}

describe("diagram classification", () => {
  it("classifies the same encryption prompt as flowchart when it says flow chart", async () => {
    const result = await classifyDiagram(ENCRYPTION_PROMPT, failingModel)
    expect(result.type).toBe("flowchart")
  })

  it("classifies the same encryption prompt as architecture when it says system design", async () => {
    const result = await classifyDiagram(
      ENCRYPTION_SYSTEM_DESIGN_PROMPT,
      failingModel,
    )
    expect(result.type).toBe("architecture")
  })

  it("classifies technology lists as architecture unless flow chart is explicit", () => {
    const prompt =
      "Build an app with Next.js, Python, R2 and Better Auth that encrypts images for 24 hours."
    expect(classifyByRules(prompt)?.type).toBe("architecture")
    expect(classifyByRules(`flow chart: ${prompt}`)?.type).toBe("flowchart")
  })

  it("keeps process language as flowchart", () => {
    expect(classifyByRules("What happens when a user signs up and verifies email?")?.type).toBe(
      "flowchart",
    )
  })
})
