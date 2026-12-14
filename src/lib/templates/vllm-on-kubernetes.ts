import { SCHEMA_VERSION, type Graph } from "@/lib/graph/schema"
import { te, tg, tn } from "./helpers"

export const vllmOnKubernetes: Graph = {
  schemaVersion: SCHEMA_VERSION,
  groups: [
    tg("cluster", "kubernetes-cluster", "Kubernetes cluster", 224, 128, 1024, 464),
  ],
  nodes: [
    tn("client", "client", "Client", 0, 352),
    tn(
      "traefik",
      "reverse-proxy",
      "Traefik",
      288,
      224,
      { technology: "Traefik" },
      "cluster",
    ),
    tn(
      "litellm",
      "llm-gateway",
      "LiteLLM",
      512,
      224,
      { technology: "LiteLLM" },
      "cluster",
    ),
    tn(
      "vllm",
      "inference-server",
      "vLLM",
      768,
      224,
      {
        technology: "vLLM",
        gpu: "A100 80GB",
        replicas: 2,
        autoscaling: true,
      },
      "cluster",
    ),
    tn(
      "weights",
      "object-storage",
      "Model weights",
      768,
      368,
      { technology: "S3" },
      "cluster",
    ),
    tn(
      "prometheus",
      "monitoring",
      "Prometheus",
      512,
      368,
      { technology: "Prometheus" },
      "cluster",
    ),
  ],
  edges: [
    te("e1", "client", "traefik", { protocol: "https" }),
    te("e2", "traefik", "litellm", { protocol: "https" }),
    te("e3", "litellm", "vllm", { protocol: "http" }),
    te("e4", "vllm", "weights", { protocol: "https" }),
    te("e5", "litellm", "prometheus", { protocol: "tcp", label: "metrics" }),
    te("e6", "vllm", "prometheus", { protocol: "tcp", label: "metrics" }),
  ],
}
