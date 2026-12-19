import { describe, expect, it } from "vitest"

import { layoutDiagram } from "./layout"
import { DiagramSchema } from "./schema"
import { architectureDiagram, encryptionDiagram } from "./test-fixtures"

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
  const minX = box.x + 1
  const maxX = box.x + box.width - 1
  const minY = box.y + 1
  const maxY = box.y + box.height - 1
  if (Math.abs(a.x - b.x) < 0.01) {
    if (a.x <= minX || a.x >= maxX) return false
    const y1 = Math.min(a.y, b.y)
    const y2 = Math.max(a.y, b.y)
    return y2 > minY && y1 < maxY
  }
  if (Math.abs(a.y - b.y) < 0.01) {
    if (a.y <= minY || a.y >= maxY) return false
    const x1 = Math.min(a.x, b.x)
    const x2 = Math.max(a.x, b.x)
    return x2 > minX && x1 < maxX
  }
  for (let step = 1; step < 20; step += 1) {
    const t = step / 20
    const x = a.x + (b.x - a.x) * t
    const y = a.y + (b.y - a.y) * t
    if (x > minX && x < maxX && y > minY && y < maxY) return true
  }
  return false
}

describe("layoutDiagram", () => {
  it("lays out the acceptance flowchart in a serpentine grid without crossings", async () => {
    const diagram = DiagramSchema.parse(encryptionDiagram)
    const layout = await layoutDiagram(diagram)
    expect(layout.mode).toBe("serpentine")

    const boxes = diagram.nodes.map((node) => {
      const box = layout.nodes[node.id]
      expect(box).toBeDefined()
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.y).toBeGreaterThanOrEqual(0)
      expect([140, 180, 220]).toContain(box.width)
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

    // Row 0 runs left to right and row 1 runs right to left.
    expect(layout.nodes.sender_opens.y).toBeLessThan(layout.nodes.store_ciphertext.y)
    expect(layout.nodes.sender_opens.x).toBeLessThan(layout.nodes.sign_in.x)
    expect(layout.nodes.store_ciphertext.x).toBeGreaterThan(layout.nodes.generate_link.x)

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

  it("lays out the system design as tier columns inside a frame with a breakdown", async () => {
    const diagram = DiagramSchema.parse(architectureDiagram)
    const layout = await layoutDiagram(diagram)
    expect(layout.mode).toBe("architecture")
    expect(layout.frame).toBeDefined()
    expect(layout.breakdown).toBeDefined()

    const frame = layout.frame!
    const breakdown = layout.breakdown!
    expect(breakdown.x).toBeGreaterThan(frame.x)
    expect(breakdown.y).toBeGreaterThan(frame.y)
    expect(breakdown.x + breakdown.width).toBeLessThanOrEqual(frame.x + frame.width + 0.5)
    expect(breakdown.y + breakdown.height).toBeLessThanOrEqual(frame.y + frame.height + 0.5)

    const frontend = layout.groups.frontend
    const backend = layout.groups.backend
    const data = layout.groups.data
    expect(frontend).toBeDefined()
    expect(backend).toBeDefined()
    expect(data).toBeDefined()
    expect(frontend.x).toBeLessThan(backend.x)
    expect(backend.x).toBeLessThan(data.x)
    expect(frontend.width).toBe(240)

    const actors = diagram.nodes.filter((node) => node.kind === "actor")
    for (const actor of actors) {
      const box = layout.nodes[actor.id]
      expect(box).toBeDefined()
      expect(box.x).toBeLessThan(frontend.x)
      expect(box.x + box.width).toBeLessThanOrEqual(frame.x + frame.width)
    }

    for (const node of diagram.nodes) {
      const box = layout.nodes[node.id]
      expect(box).toBeDefined()
      expect(box.x).toBeGreaterThanOrEqual(frame.x)
      expect(box.y).toBeGreaterThanOrEqual(frame.y)
      expect(box.x + box.width).toBeLessThanOrEqual(frame.x + frame.width + 0.5)
      expect(box.y + box.height).toBeLessThanOrEqual(frame.y + frame.height + 0.5)
      if (node.kind !== "actor" && node.group) {
        const group = layout.groups[node.group]
        expect(box.x).toBeGreaterThanOrEqual(group.x)
        expect(box.y).toBeGreaterThanOrEqual(group.y)
        expect(box.x + box.width).toBeLessThanOrEqual(group.x + group.width + 0.5)
        expect(box.y + box.height).toBeLessThanOrEqual(group.y + group.height + 0.5)
      }
    }

    // All column groups have the same width and are centered against the tallest.
    expect(backend.width).toBe(240)
    expect(data.width).toBe(240)

    diagram.edges.forEach((edge, index) => {
      const points = layout.edges[index]?.points ?? []
      expect(points.length).toBeGreaterThanOrEqual(2)
      expect(points.every((point) => Number.isFinite(point.x) && Number.isFinite(point.y))).toBe(
        true,
      )
    })
  })

  it("falls back to ELK layered layout for flowchart loops", async () => {
    const diagram = DiagramSchema.parse({
      ...encryptionDiagram,
      edges: [
        ...encryptionDiagram.edges,
        { from: "fetch_decrypt", to: "encrypt", label: "retry", style: "solid" },
      ],
    })
    const layout = await layoutDiagram(diagram)
    expect(layout.mode).toBe("elk")
    expect(Object.keys(layout.nodes)).toHaveLength(diagram.nodes.length)
  })
})
