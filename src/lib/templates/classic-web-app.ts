import { SCHEMA_VERSION, type Graph } from "@/lib/graph/schema"
import { te, tn } from "./helpers"

export const classicWebApp: Graph = {
  schemaVersion: SCHEMA_VERSION,
  groups: [],
  nodes: [
    tn("client", "client", "Client", 0, 240),
    tn("cdn", "cdn", "CDN", 224, 240),
    tn("lb", "load-balancer", "Load balancer", 448, 240),
    tn("backend", "backend", "Backend service", 672, 240, { replicas: 2 }),
    tn("auth", "auth-service", "Auth service", 672, 400),
    tn("db", "database", "Database", 960, 144, { technology: "PostgreSQL" }),
    tn("cache", "cache", "Cache", 960, 304, { technology: "Redis" }),
    tn("queue", "queue", "Queue", 960, 464, { technology: "SQS" }),
    tn("worker", "worker", "Worker", 1216, 464),
    tn("monitoring", "monitoring", "Monitoring", 960, 640, {
      technology: "Grafana",
    }),
  ],
  edges: [
    te("e1", "client", "cdn", { protocol: "https" }),
    te("e2", "cdn", "lb", { protocol: "https" }),
    te("e3", "lb", "backend", { protocol: "https" }),
    te("e4", "backend", "auth", { protocol: "grpc" }),
    te("e5", "backend", "db", { protocol: "sql" }),
    te("e6", "backend", "cache", { protocol: "tcp" }),
    te("e7", "backend", "queue", { protocol: "amqp", async: true }),
    te("e8", "queue", "worker", { protocol: "amqp", async: true }),
    te("e9", "backend", "monitoring", { protocol: "tcp", label: "metrics" }),
  ],
}
