import { SCHEMA_VERSION, type Graph } from "@/lib/graph/schema"
import { te, tn } from "./helpers"

export const agentWithTools: Graph = {
  schemaVersion: SCHEMA_VERSION,
  groups: [],
  nodes: [
    tn("client", "client", "Client", 0, 304),
    tn("orchestrator", "backend", "Agent orchestrator", 224, 304, {
      replicas: 1,
    }),
    tn("llm-gateway", "llm-gateway", "LLM gateway", 480, 176, {
      technology: "LiteLLM",
    }),
    tn("provider", "external-service", "OpenAI API", 736, 176, {
      technology: "GPT",
    }),
    tn("search", "backend", "Search tool", 480, 336, { replicas: 1 }),
    tn("code", "backend", "Code runner", 480, 464, { replicas: 1 }),
    tn("db-query", "backend", "Database query tool", 480, 592, { replicas: 1 }),
    tn("queue", "queue", "Tool queue", 736, 464, { technology: "SQS" }),
    tn("database", "database", "Conversation memory", 736, 592, {
      technology: "PostgreSQL",
    }),
    tn("monitoring", "monitoring", "Monitoring", 736, 720, {
      technology: "Langfuse",
    }),
  ],
  edges: [
    te("e1", "client", "orchestrator", { protocol: "https" }),
    te("e2", "orchestrator", "llm-gateway", { protocol: "https" }),
    te("e3", "llm-gateway", "provider", { protocol: "https" }),
    te("e4", "orchestrator", "search", { protocol: "https" }),
    te("e5", "orchestrator", "code", { protocol: "https" }),
    te("e6", "orchestrator", "db-query", { protocol: "https" }),
    te("e7", "orchestrator", "queue", { protocol: "amqp", async: true }),
    te("e8", "queue", "code", { protocol: "amqp", async: true }),
    te("e9", "orchestrator", "database", { protocol: "sql" }),
    te("e10", "db-query", "database", { protocol: "sql" }),
    te("e11", "orchestrator", "monitoring", { protocol: "tcp", label: "spans" }),
  ],
}
