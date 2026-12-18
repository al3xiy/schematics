import { describe, expect, it } from "vitest"

import { layoutDiagram } from "./layout"
import { DiagramSchema } from "./schema"
import { encryptionDiagram } from "./test-fixtures"

function boxesOverlap(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
) {
  return (
    a.x < b.x + b.width - 0.5 &&
    a.x + a.width > b.x + 0.5 &&
    a.y < b.y + b.height - 0.5 &&
    a.y + a.height > b.y + 0.5
  )
}

function segmentIntersectsBox(
  a: { x: number; y: number },
  b: { x: number; y: number },
  box: { x: number; y: number; width: number; height: number },
) {
  // Inset by 1px so a segment touching a node boundary is allowed.
  const minX = box.x + 1
  const maxX = box.x + box.width - 1
  const minY = box.y + 1
  const maxY = box.y + box.height - 1
  if (Math.abs(a.x - b.x) < 0.01) {
    // Vertical segment.
    if (a.x <= minX || a.x >= maxX) return false
    const y1 = Math.min(a.y, b.y)
    const y2 = Math.max(a.y, b.y)
    return y2 > minY && y1 < maxY
  }
  if (Math.abs(a.y - b.y) < 0.01) {
    // Horizontal segment.
    if (a.y <= minY || a.y >= maxY) return false
    const x1 = Math.min(a.x, b.x)
    const x2 = Math.max(a.x, b.x)
    return x2 > minX && x1 < maxX
  }
  // Diagonal fallback: sample points.
  for (let step = 1; step < 20; step += 1) {
    const t = step / 20
    const x = a.x + (b.x - a.x) * t
    const y = a.y + (b.y - a.y) * t
    if (x > minX && x < maxX && y > minY && y < maxY) return true
  }
  return false
}

describe("layoutDiagram", () => {
  it("lays out the acceptance flowchart without overlaps or clipped nodes", async () => {
    const diagram = DiagramSchema.parse(encryptionDiagram)
    const layout = await layoutDiagram(diagram)

    const boxes = diagram.nodes.map((node) => {
      const box = layout.nodes[node.id]
      expect(box).toBeDefined()
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.y).toBeGreaterThanOrEqual(0)
      expect(box.width).toBeGreaterThan(0)
      expect(box.height).toBeGreaterThan(0)
      return { id: node.id, ...box }
    })

    for (let i = 0; i < boxes.length; i += 1) {
      for (let j = i + 1; j < boxes.length; j += 1) {
        expect(
          boxesOverlap(boxes[i], boxes[j]),
          `${boxes[i].id} overlaps ${boxes[j].id}`,
        ).toBe(false)
      }
    }

    expect(layout.width).toBeGreaterThanOrEqual(
      Math.max(...boxes.map((box) => box.x + box.width)) - 1,
    )
    expect(layout.height).toBeGreaterThanOrEqual(
      Math.max(...boxes.map((box) => box.y + box.height)) - 1,
    )

    diagram.edges.forEach((edge, index) => {
      const points = layout.edges[index]?.points ?? []
      expect(points.length).toBeGreaterThanOrEqual(2)
      for (let i = 1; i < points.length; i += 1) {
        for (const box of boxes) {
          if (box.id === edge.from || box.id === edge.to) continue
          expect(
            segmentIntersectsBox(points[i - 1], points[i], box),
            `edge ${edge.from}->${edge.to} crosses ${box.id}`,
          ).toBe(false)
        }
      }
    })
  })

  it("lays out grouped diagrams with absolute nested positions and sizes", async () => {
    const diagram = DiagramSchema.parse({
      type: "architecture",
      title: "Nested groups",
      direction: "right",
      groups: [
        { id: "app", label: "Encryption Service" },
        { id: "storage", label: "Storage" },
      ],
      nodes: [
        { id: "web", label: "Nextjs Frontend", kind: "step", group: "app" },
        { id: "api", label: "Python Backend", kind: "step", group: "app" },
        { id: "r2", label: "R2", kind: "store", group: "storage" },
        { id: "keys", label: "Encryption keys", kind: "store", group: "storage" },
        { id: "auth", label: "Better Auth", kind: "external" },
      ],
      edges: [
        { from: "web", to: "api", label: "API" },
        { from: "api", to: "r2", label: "store" },
        { from: "api", to: "keys", label: "keys" },
        { from: "api", to: "auth", label: "auth" },
      ],
      assumptions: [],
    })
    const layout = await layoutDiagram(diagram)
    for (const group of diagram.groups) {
      const box = layout.groups[group.id]
      expect(box).toBeDefined()
      expect(box.width).toBeGreaterThan(0)
      expect(box.height).toBeGreaterThan(0)
    }
    for (const node of diagram.nodes) {
      const nodeBox = layout.nodes[node.id]
      expect(nodeBox).toBeDefined()
      if (!node.group) continue
      const groupBox = layout.groups[node.group]
      expect(nodeBox.x).toBeGreaterThanOrEqual(groupBox.x)
      expect(nodeBox.y).toBeGreaterThanOrEqual(groupBox.y)
      expect(nodeBox.x + nodeBox.width).toBeLessThanOrEqual(
        groupBox.x + groupBox.width + 0.5,
      )
      expect(nodeBox.y + nodeBox.height).toBeLessThanOrEqual(
        groupBox.y + groupBox.height + 0.5,
      )
    }
  })
})
