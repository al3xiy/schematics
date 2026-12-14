import { SCHEMA_VERSION, type Graph } from "@/lib/graph/schema"
import { te, tn } from "./helpers"

export const ragChatbot: Graph = {
  schemaVersion: SCHEMA_VERSION,
  groups: [],
  nodes: [
    tn("client", "client", "Client", 0, 80),
    tn("gateway", "api-gateway", "API gateway", 224, 80, {
      replicas: 1,
      authRequired: true,
      rateLimited: false,
    }),
    tn("backend", "backend", "RAG service", 448, 80, { replicas: 1 }),
    tn("llm-gateway", "llm-gateway", "LLM gateway", 672, 80, {
      technology: "LiteLLM",
    }),
    tn("inference", "inference-server", "Inference server", 672, 192, {
      technology: "vLLM",
      gpu: "A100 80GB",
      replicas: 1,
      autoscaling: false,
    }),
    tn("vector-db", "vector-db", "Vector database", 448, 192, {
      technology: "Chroma",
    }),
    tn("object-storage", "object-storage", "Object storage", 672, 304, {
      technology: "S3",
    }),
    tn("queue", "queue", "Ingestion queue", 224, 304, {
      technology: "SQS",
    }),
    tn("worker", "worker", "Ingestion worker", 448, 304),
    tn("monitoring", "monitoring", "Monitoring", 0, 304, {
      technology: "Prometheus",
    }),
  ],
  edges: [
    te("e1", "client", "gateway", { protocol: "https" }),
    te("e2", "gateway", "backend", { protocol: "https" }),
    te("e3", "backend", "llm-gateway", { protocol: "https" }),
    te("e4", "llm-gateway", "inference", { protocol: "http" }),
    te("e5", "backend", "vector-db", { protocol: "tcp", label: "retrieve" }),
    te("e6", "backend", "queue", { protocol: "amqp", async: true, label: "ingest" }),
    te("e7", "queue", "worker", { protocol: "amqp", async: true }),
    te("e8", "worker", "object-storage", { protocol: "https" }),
    te("e9", "worker", "vector-db", { protocol: "tcp", label: "embed" }),
    te("e10", "backend", "monitoring", { protocol: "tcp", label: "traces" }),
  ],
}
