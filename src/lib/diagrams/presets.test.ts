import { describe, expect, it } from "vitest"
import { CATALOG_EXAMPLES, DIAGRAM_CODE_TYPES, buildDiagramCodePreset } from "@/lib/diagrams/presets"
import { Graph } from "@/lib/graph/schema"

describe("presets", () => {
  it("diagram code presets validate", () => {
    for (const type of DIAGRAM_CODE_TYPES) {
      const preset = buildDiagramCodePreset(type.id)
      const graph = preset.build()
      expect(Graph.safeParse(graph).success).toBe(true)
      expect(graph.nodes.length + (graph.annotations?.length ?? 0)).toBeGreaterThan(0)
    }
  })
  it("catalog examples validate", () => {
    for (const example of CATALOG_EXAMPLES) {
      const graph = example.build()
      const result = Graph.safeParse(graph)
      if (!result.success) throw new Error(example.id + " " + JSON.stringify(result.error.issues))
      expect((graph.annotations?.length ?? 0) + graph.nodes.length).toBeGreaterThan(0)
    }
  })
})
