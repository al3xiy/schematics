import { describe, expect, it } from "vitest"

import {
  DiagramSchema,
  diagramWarnings,
  formatDiagramIssues,
} from "./schema"
import { architectureDiagram, encryptionDiagram } from "./test-fixtures"

function issuesFor(input: unknown) {
  const result = DiagramSchema.safeParse(input)
  expect(result.success).toBe(false)
  if (result.success) return []
  return formatDiagramIssues(result.error)
}

describe("DiagramSchema", () => {
  it("accepts the encryption acceptance diagram", () => {
    const parsed = DiagramSchema.safeParse(encryptionDiagram)
    if (!parsed.success) throw new Error(formatDiagramIssues(parsed.error).join("\n"))
    expect(parsed.data.nodes).toHaveLength(12)
    expect(parsed.data.type).toBe("flowchart")
  })

  it("rejects duplicate node ids", () => {
    const bad = {
      ...encryptionDiagram,
      nodes: [...encryptionDiagram.nodes, { ...encryptionDiagram.nodes[1] }],
    }
    expect(issuesFor(bad).join("\n")).toContain("duplicate node id: sign_in")
  })

  it("rejects unknown groups and orphan nodes", () => {
    const bad = {
      ...encryptionDiagram,
      nodes: [
        ...encryptionDiagram.nodes.map((node, index) =>
          index === 0 ? { ...node, group: "missing_group" } : node,
        ),
        { id: "orphan", label: "Orphan step", kind: "step" },
      ],
    }
    const issues = issuesFor(bad).join("\n")
    expect(issues).toContain("node sender_opens uses unknown group missing_group")
    expect(issues).toContain("orphan node: orphan")
  })

  it("rejects a flowchart without exactly one start", () => {
    const bad = {
      ...encryptionDiagram,
      nodes: encryptionDiagram.nodes.map((node) =>
        node.id === "sign_in" ? { ...node, kind: "start" } : node,
      ),
    }
    expect(issuesFor(bad).join("\n")).toContain(
      "flowchart needs exactly one start, found 2",
    )
  })

  it("rejects decisions with fewer than two labelled outgoing edges", () => {
    const bad = {
      ...encryptionDiagram,
      edges: encryptionDiagram.edges.filter((edge) => edge.to !== "fetch_decrypt"),
    }
    const issues = issuesFor(bad).join("\n")
    expect(issues).toContain("decision expired_check needs at least 2 outgoing edges")
  })

  it("requires labels on every decision exit", () => {
    const bad = {
      ...encryptionDiagram,
      edges: encryptionDiagram.edges.map((edge) =>
        edge.from === "expired_check" && edge.to === "fetch_decrypt"
          ? { ...edge, label: undefined }
          : edge,
      ),
    }
    expect(issuesFor(bad).join("\n")).toContain(
      "decision expired_check: every outgoing edge needs a label",
    )
  })

  it("rejects a detail that repeats the label", () => {
    const bad = {
      ...encryptionDiagram,
      nodes: encryptionDiagram.nodes.map((node) =>
        node.id === "sign_in" ? { ...node, detail: "Sign in" } : node,
      ),
    }
    expect(issuesFor(bad).join("\n")).toContain(
      "node sign_in: detail repeats the label",
    )
  })

  it("rejects invalid ids and groups with one member", () => {
    const bad = {
      ...encryptionDiagram,
      groups: [{ id: "tiny_group", label: "Tiny group" }],
      nodes: encryptionDiagram.nodes.map((node) =>
        node.id === "sign_in"
          ? { ...node, id: "Sign In", group: "tiny_group" }
          : node,
      ),
      edges: encryptionDiagram.edges.map((edge) => ({
        ...edge,
        from: edge.from === "sign_in" ? "Sign In" : edge.from,
        to: edge.to === "sign_in" ? "Sign In" : edge.to,
      })),
    }
    const issues = issuesFor(bad).join("\n")
    expect(issues).toContain("group tiny_group needs at least 2 members")
    expect(issues).toContain("lowercase snake_case")
  })
})

describe("architecture schema", () => {
  it("accepts the system design acceptance diagram and warns on missing mentions", () => {
    const parsed = DiagramSchema.safeParse(architectureDiagram)
    if (!parsed.success) {
      throw new Error(formatDiagramIssues(parsed.error).join("\n"))
    }
    expect(parsed.data.type).toBe("architecture")
    expect(parsed.data.groups).toHaveLength(3)
    expect(parsed.data.nodes.filter((node) => node.kind === "actor")).toHaveLength(2)
    expect(parsed.data.breakdown?.steps).toHaveLength(5)
    expect(diagramWarnings(parsed.data)).toEqual([])

    const withUnmentioned = {
      ...architectureDiagram,
      breakdown: {
        ...architectureDiagram.breakdown!,
        steps: architectureDiagram.breakdown!.steps.map((step) =>
          step.replaceAll("Cleanup Worker", "Worker"),
        ),
      },
    }
    const result = DiagramSchema.safeParse(withUnmentioned)
    expect(result.success).toBe(true)
    if (result.success) {
      const warnings = diagramWarnings(result.data)
      expect(warnings.join("\n")).toContain("cleanup_worker")
    }
  })

  it("requires groups, tiers, actors, edge labels and a breakdown", () => {
    const bad = {
      ...architectureDiagram,
      groups: architectureDiagram.groups.map((group) => ({ ...group, tier: undefined })),
      nodes: architectureDiagram.nodes.map((node) =>
        node.kind === "actor" ? { ...node, kind: "step" as const } : { ...node, group: undefined },
      ),
      edges: architectureDiagram.edges.map((edge) => ({ ...edge, label: undefined })),
      breakdown: undefined,
    }
    const issues = issuesFor(bad).join("\n")
    expect(issues).toContain("architecture needs at least one actor")
    expect(issues).toContain("needs a group")
    expect(issues).toContain("needs a tier")
    expect(issues).toContain("architecture edge")
    expect(issues).toContain("needs a label")
    expect(issues).toContain("architecture needs a breakdown")
  })

  it("rejects more than 14 architecture nodes and fewer than two groups", () => {
    const extraNodes = Array.from({ length: 6 }, (_, index) => ({
      id: `extra_${index}`,
      label: `Extra ${index}`,
      kind: "step" as const,
      group: "backend",
      icon: "lucide:server",
    }))
    const bad = {
      ...architectureDiagram,
      groups: [architectureDiagram.groups[1]],
      nodes: [...architectureDiagram.nodes, ...extraNodes].map((node) =>
        node.kind === "actor" ? node : { ...node, group: "backend" },
      ),
      edges: architectureDiagram.edges.map((edge) => edge),
    }
    const issues = issuesFor(bad).join("\n")
    expect(issues).toContain("architecture needs at most 14 nodes")
    expect(issues).toContain("architecture needs at least 2 groups")
  })

  it("enforces namespaced icons", () => {
    const bad = {
      ...architectureDiagram,
      nodes: architectureDiagram.nodes.map((node, index) =>
        index === 0 ? { ...node, icon: "user" } : node,
      ),
    }
    expect(issuesFor(bad).join("\n")).toContain("lucide:<name> or brand:<slug>")

    const good = {
      ...architectureDiagram,
      nodes: architectureDiagram.nodes.map((node, index) =>
        index === 0 ? { ...node, icon: "lucide:user" } : node,
      ),
    }
    expect(DiagramSchema.safeParse(good).success).toBe(true)
  })
})
