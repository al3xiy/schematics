import type { Graph, ScaleTier } from "@/lib/graph/schema"
import { agentWithTools } from "./agent-with-tools"
import { classicWebApp } from "./classic-web-app"
import { dailyResearchAgent } from "./daily-research-agent"
import { ragChatbot } from "./rag-chatbot"
import { vllmOnKubernetes } from "./vllm-on-kubernetes"

export interface Template {
  slug: string
  title: string
  description: string
  tier: ScaleTier
  graph: Graph
}

export const TEMPLATES: Template[] = [
  {
    slug: "classic-web-app",
    title: "Classic web app",
    description: "Backend, cache, queue and workers behind a load balancer",
    tier: "10k",
    graph: classicWebApp,
  },
  {
    slug: "rag-chatbot",
    title: "RAG chatbot",
    description: "Retrieval with a vector store and an inference server",
    tier: "10k",
    graph: ragChatbot,
  },
  {
    slug: "agent-with-tools",
    title: "Agent with tools",
    description: "Orchestrator and tool services with conversation memory",
    tier: "10k",
    graph: agentWithTools,
  },
  {
    slug: "vllm-on-kubernetes",
    title: "vLLM on Kubernetes",
    description: "GPU inference behind a gateway inside a cluster boundary",
    tier: "1m",
    graph: vllmOnKubernetes,
  },
  {
    slug: "daily-research-agent",
    title: "Daily research agent",
    description: "Next.js agent loop with search APIs, Groq, Resend and Postgres",
    tier: "10k",
    graph: dailyResearchAgent,
  },
]

export function getTemplate(slug: string | null | undefined): Template | undefined {
  if (!slug) return undefined
  return TEMPLATES.find((template) => template.slug === slug)
}

export function templateBySlug(slug: string): Template {
  const template = getTemplate(slug)
  if (!template) throw new Error(`Unknown template: ${slug}`)
  return template
}
