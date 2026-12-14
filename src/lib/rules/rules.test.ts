import { describe, expect, it } from "vitest"

import {
  SCHEMA_VERSION,
  type Graph,
  type GraphEdge,
  type GraphNode,
  type NodeKind,
  type NodeProps,
  type ScaleTier,
} from "@/lib/graph/schema"
import { TEMPLATES } from "@/lib/templates"
import { R001 } from "./R001"
import { R002 } from "./R002"
import { R003 } from "./R003"
import { R004 } from "./R004"
import { R005 } from "./R005"
import { R006 } from "./R006"
import { R007 } from "./R007"
import { R008 } from "./R008"
import { R009 } from "./R009"
import { R010 } from "./R010"
import { R011 } from "./R011"
import { R012 } from "./R012"
import { R013 } from "./R013"
import type { Rule } from "./types"
import { runRules } from "./index"

function node(
  id: string,
  kind: NodeKind,
  props: Partial<NodeProps> = {},
): GraphNode {
  return {
    id,
    kind,
    label: id,
    position: { x: 0, y: 0 },
    props: { replicas: 1, ...props },
  }
}

function edge(
  id: string,
  source: string,
  target: string,
  async = false,
): GraphEdge {
  return { id, source, target, protocol: "https", async }
}

function graph(nodes: GraphNode[], edges: GraphEdge[] = []): Graph {
  return {
    schemaVersion: SCHEMA_VERSION,
    nodes,
    edges,
    groups: [],
  }
}

function run(rule: Rule, input: Graph, tier: ScaleTier = "10k") {
  return rule(input, { tier })
}

describe("R001 stateful single point of failure", () => {
  it("flags a single stateful database", () => {
    expect(run(R001, graph([node("db", "database")]))).toHaveLength(1)
  })
  it("passes a replicated database", () => {
    expect(run(R001, graph([node("db", "database", { replicas: 2 })]))).toHaveLength(0)
  })
})

describe("R002 stateless single instance", () => {
  it("flags a single backend with no load balancer", () => {
    expect(
      run(R002, graph([node("web", "backend")], [edge("e1", "client", "web")])),
    ).toHaveLength(1)
  })
  it("passes a backend behind a load balancer", () => {
    const input = graph(
      [
        node("client", "client"),
        node("lb", "load-balancer", { replicas: 2 }),
        node("web", "backend"),
      ],
      [edge("e1", "client", "lb"), edge("e2", "lb", "web")],
    )
    expect(run(R002, input)).toHaveLength(0)
  })
})

describe("R003 missing cache", () => {
  it("flags a database read by a backend with no cache", () => {
    const input = graph(
      [node("web", "backend"), node("db", "database")],
      [edge("e1", "web", "db")],
    )
    expect(run(R003, input)).toHaveLength(1)
  })
  it("passes when the graph has a cache", () => {
    const input = graph(
      [node("web", "backend"), node("db", "database"), node("cache", "cache")],
      [edge("e1", "web", "db"), edge("e2", "web", "cache")],
    )
    expect(run(R003, input)).toHaveLength(0)
  })
})

describe("R004 unbounded queue", () => {
  it("flags a queue without a maximum or dead-letter queue", () => {
    expect(run(R004, graph([node("jobs", "queue")]))).toHaveLength(1)
  })
  it("passes a bounded queue with a dead-letter queue", () => {
    const input = graph([
      node("jobs", "queue", { maxQueueLength: 10_000, hasDeadLetterQueue: true }),
    ])
    expect(run(R004, input)).toHaveLength(0)
  })
})

describe("R005 no auth boundary", () => {
  it("flags a client reaching a backend without auth", () => {
    const input = graph(
      [node("client", "client"), node("web", "backend")],
      [edge("e1", "client", "web")],
    )
    expect(run(R005, input)).toHaveLength(1)
  })
  it("passes when an auth service is on the path", () => {
    const input = graph(
      [node("client", "client"), node("auth", "auth-service"), node("web", "backend")],
      [edge("e1", "client", "auth"), edge("e2", "auth", "web")],
    )
    expect(run(R005, input)).toHaveLength(0)
  })
})

describe("R006 no observability", () => {
  it("flags four components with no monitoring", () => {
    const input = graph([
      node("client", "client"),
      node("lb", "load-balancer"),
      node("web", "backend"),
      node("db", "database"),
    ])
    expect(run(R006, input)).toHaveLength(1)
  })
  it("passes when monitoring is present", () => {
    const input = graph([
      node("client", "client"),
      node("web", "backend"),
      node("monitor", "monitoring"),
      node("db", "database"),
    ])
    expect(run(R006, input)).toHaveLength(0)
  })
})

describe("R007 exposed datastore", () => {
  it("flags a client connected straight to a database", () => {
    const input = graph(
      [node("client", "client"), node("db", "database")],
      [edge("e1", "client", "db")],
    )
    expect(run(R007, input)).toHaveLength(1)
  })
  it("passes a database behind a backend", () => {
    const input = graph(
      [node("client", "client"), node("web", "backend"), node("db", "database")],
      [edge("e1", "client", "web"), edge("e2", "web", "db")],
    )
    expect(run(R007, input)).toHaveLength(0)
  })
})

describe("R008 replicas without load balancing", () => {
  it("flags a replicated backend reached directly", () => {
    const input = graph(
      [node("client", "client"), node("web", "backend", { replicas: 3 })],
      [edge("e1", "client", "web")],
    )
    expect(run(R008, input)).toHaveLength(1)
  })
  it("passes when a load balancer sits in front", () => {
    const input = graph(
      [
        node("client", "client"),
        node("lb", "load-balancer"),
        node("web", "backend", { replicas: 3 }),
      ],
      [edge("e1", "client", "lb"), edge("e2", "lb", "web")],
    )
    expect(run(R008, input)).toHaveLength(0)
  })
})

describe("R009 LLM without gateway", () => {
  it("flags a backend calling an inference server directly", () => {
    const input = graph(
      [node("web", "backend"), node("inference", "inference-server")],
      [edge("e1", "web", "inference")],
    )
    expect(run(R009, input)).toHaveLength(1)
  })
  it("passes when an LLM gateway exists", () => {
    const input = graph(
      [
        node("web", "backend"),
        node("inference", "inference-server"),
        node("gateway", "llm-gateway"),
      ],
      [edge("e1", "web", "inference")],
    )
    expect(run(R009, input)).toHaveLength(0)
  })
})

describe("R010 inference without scaling or buffering", () => {
  it("flags a fixed single inference server at 10k", () => {
    expect(
      run(R010, graph([node("inference", "inference-server")]), "10k"),
    ).toHaveLength(1)
  })
  it("passes an autoscaling inference server", () => {
    const input = graph([
      node("inference", "inference-server", { autoscaling: true }),
    ])
    expect(run(R010, input)).toHaveLength(0)
  })
})

describe("R011 no backups on datastore", () => {
  it("flags a database without backups", () => {
    expect(run(R011, graph([node("db", "database")]), "1m")).toHaveLength(1)
  })
  it("passes a database with backups", () => {
    expect(
      run(R011, graph([node("db", "database", { backupEnabled: true })]), "1m"),
    ).toHaveLength(0)
  })
})

describe("R012 no rate limiting at the edge", () => {
  it("flags an entry reverse proxy without rate limiting", () => {
    const input = graph(
      [node("client", "client"), node("proxy", "reverse-proxy")],
      [edge("e1", "client", "proxy")],
    )
    expect(run(R012, input)).toHaveLength(1)
  })
  it("passes an entry reverse proxy with rate limiting", () => {
    const input = graph(
      [node("client", "client"), node("proxy", "reverse-proxy", { rateLimited: true })],
      [edge("e1", "client", "proxy")],
    )
    expect(run(R012, input)).toHaveLength(0)
  })
})

describe("R013 orphan or long synchronous chain", () => {
  it("flags a node with no edges", () => {
    expect(run(R013, graph([node("lonely", "cache")]))).toHaveLength(1)
  })
  it("passes a connected path", () => {
    const input = graph(
      [node("client", "client"), node("web", "backend")],
      [edge("e1", "client", "web")],
    )
    expect(run(R013, input)).toHaveLength(0)
  })
  it("flags a chain of more than four synchronous edges", () => {
    const nodes = Array.from({ length: 6 }, (_, index) =>
      node(`n${index}`, index === 0 ? "client" : "backend"),
    )
    const edges = Array.from({ length: 5 }, (_, index) =>
      edge(`e${index}`, `n${index}`, `n${index + 1}`),
    )
    const findings = run(R013, graph(nodes, edges))
    expect(findings.some((finding) => finding.title === "Long synchronous chain")).toBe(
      true,
    )
  })
})

describe("templates", () => {
  it.each(TEMPLATES)(
    "$slug validates and produces at least two findings",
    (template) => {
      const parsed = runRules(template.graph, template.tier)
      expect(parsed.length).toBeGreaterThanOrEqual(2)
    },
  )
})
