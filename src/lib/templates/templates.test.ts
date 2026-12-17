import { describe, expect, it } from "vitest"

import { Graph } from "@/lib/graph/schema"
import { runRules } from "@/lib/rules"
import { layoutGraph } from "@/lib/graph/layout"
import { TEMPLATES } from "."

describe("templates", () => {
  for (const template of TEMPLATES) {
    it(`${template.slug} validates against the graph schema`, () => {
      const parsed = Graph.safeParse(template.graph)
      expect(parsed.success).toBe(true)
    })

    it(`${template.slug} produces at least two findings at its tier`, () => {
      const findings = runRules(template.graph, template.tier)
      expect(findings.length).toBeGreaterThanOrEqual(2)
    })

    it(`${template.slug} sits on the 16px grid`, () => {
      for (const node of template.graph.nodes) {
        expect(node.position.x % 16).toBe(0)
        expect(node.position.y % 16).toBe(0)
      }
      for (const group of template.graph.groups) {
        expect(group.position.x % 16).toBe(0)
        expect(group.position.y % 16).toBe(0)
        expect(group.size.width % 16).toBe(0)
        expect(group.size.height % 16).toBe(0)
      }
    })

    it(`${template.slug} keeps children inside their group`, () => {
      for (const node of template.graph.nodes) {
        if (!node.parentId) continue
        const group = template.graph.groups.find((candidate) => candidate.id === node.parentId)
        expect(group).toBeTruthy()
        if (!group) continue
        expect(node.position.x).toBeGreaterThanOrEqual(group.position.x)
        expect(node.position.y).toBeGreaterThanOrEqual(group.position.y)
        expect(node.position.x + 176).toBeLessThanOrEqual(group.position.x + group.size.width)
        expect(node.position.y + 64).toBeLessThanOrEqual(group.position.y + group.size.height)
      }
    })

    it(`${template.slug} keeps nested containers inside their parent`, () => {
      for (const group of template.graph.groups) {
        if (!group.parentId) continue
        const parent = template.graph.groups.find(
          (candidate) => candidate.id === group.parentId,
        )
        expect(parent).toBeTruthy()
        if (!parent) continue
        expect(group.position.x).toBeGreaterThanOrEqual(parent.position.x)
        expect(group.position.y).toBeGreaterThanOrEqual(parent.position.y)
        expect(group.position.x + group.size.width).toBeLessThanOrEqual(
          parent.position.x + parent.size.width,
        )
        expect(group.position.y + group.size.height).toBeLessThanOrEqual(
          parent.position.y + parent.size.height,
        )
      }
    })

    it(`${template.slug} survives auto-layout`, () => {
      const laid = layoutGraph(template.graph)
      expect(laid.nodes).toHaveLength(template.graph.nodes.length)
      for (const node of laid.nodes) {
        expect(Number.isFinite(node.position.x)).toBe(true)
        expect(node.position.x % 16).toBe(0)
      }
      for (const group of laid.groups) {
        if (!group.parentId) continue
        const parent = laid.groups.find((candidate) => candidate.id === group.parentId)
        expect(parent).toBeTruthy()
        if (!parent) continue
        expect(group.position.x).toBeGreaterThanOrEqual(parent.position.x)
        expect(group.position.y).toBeGreaterThanOrEqual(parent.position.y)
        expect(group.position.x + group.size.width).toBeLessThanOrEqual(
          parent.position.x + parent.size.width,
        )
        expect(group.position.y + group.size.height).toBeLessThanOrEqual(
          parent.position.y + parent.size.height,
        )
      }
    })
  }
})
