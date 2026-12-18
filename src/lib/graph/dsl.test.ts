import { describe, expect, it } from "vitest"

import { graphToDsl, parseDsl } from "./dsl"
import { SCHEMA_VERSION, type Graph } from "./schema"

const sample: Graph = {
  schemaVersion: SCHEMA_VERSION,
  nodes: [
    {
      id: "node-1",
      kind: "client",
      label: "Frontend",
      position: { x: 0, y: 0 },
      parentId: "group-1",
      color: "blue",
      props: { replicas: 1, technology: "Next.js" },
    },
    {
      id: "node-2",
      kind: "backend",
      label: "Backend",
      position: { x: 0, y: 0 },
      parentId: "group-1",
      color: "blue",
      props: { replicas: 1, technology: "Next.js" },
    },
    {
      id: "node-3",
      kind: "database",
      label: "Postgres",
      position: { x: 0, y: 0 },
      color: "green",
      props: { replicas: 1, technology: "Neon" },
    },
  ],
  groups: [
    {
      id: "group-1",
      type: "container",
      label: "Next.js App",
      position: { x: 0, y: 0 },
      size: { width: 480, height: 320 },
      color: "white",
    },
  ],
  edges: [
    {
      id: "edge-1",
      source: "node-1",
      target: "node-2",
      protocol: "https",
      async: false,
      label: "request",
    },
    {
      id: "edge-2",
      source: "node-2",
      target: "node-3",
      protocol: "sql",
      async: true,
      label: "saves",
    },
  ],
  annotations: [],
  document: "# Overview",
}

describe("diagram as code", () => {
  it("serialises groups, nodes, edges and attributes", () => {
    const code = graphToDsl(sample)
    expect(code).toContain("Group Next.js App [color: white] {")
    expect(code).toContain("Node Frontend [kind: client, color: blue, technology: Next.js]")
    expect(code).toContain("Frontend > Backend: request")
    expect(code).toContain("Backend > Postgres: saves [async: true, protocol: sql]")
  })

  it("parses code back into a valid nested graph", () => {
    const result = parseDsl(
      `direction right
Group App [color: blue] {
  Node Frontend [kind: client, color: blue, technology: Next.js]
  Group Agent Loop {
    Node Search [kind: backend, color: blue]
    Node Scrape [kind: backend, color: blue]
  }
  Node Backend [kind: backend]
}
Node Postgres [kind: database, color: green]
Frontend > Backend: request
Backend > Postgres: saves [async: true, protocol: sql]
Search > Scrape: next
`,
      sample,
    )
    expect(result.ok).toBe(true)
    expect(result.graph?.nodes).toHaveLength(5)
    expect(result.graph?.groups).toHaveLength(2)
    expect(result.graph?.groups.find((group) => group.label === "Agent Loop")?.parentId).toBeTruthy()
    expect(result.graph?.edges.some((edge) => edge.async && edge.protocol === "sql")).toBe(true)
    expect(result.graph?.document).toBe("# Overview")
  })

  it("returns a readable error for unknown nodes", () => {
    const result = parseDsl("Node A [kind: backend]\nA > Missing: no", sample)
    expect(result.ok).toBe(false)
    expect(result.error).toContain("unknown node")
  })
})
