import {
  Activity,
  ArrowLeftRight,
  Cloud,
  Cog,
  Cpu,
  Database,
  DoorOpen,
  Globe,
  HardDrive,
  KeyRound,
  ListOrdered,
  MemoryStick,
  Monitor,
  Network,
  Server,
  Split,
  Waypoints,
  type LucideIcon,
} from "lucide-react"

import type { NodeKind, NodeProps } from "./schema"
import type { GroupType } from "./schema"

export type NodeCategory =
  | "Edge"
  | "Compute"
  | "Data"
  | "AI infrastructure"
  | "Operations"
  | "External"

export interface CatalogEntry {
  kind: NodeKind
  label: string
  category: NodeCategory
  description: string
  icon: LucideIcon
  defaultProps: NodeProps
}

export const CATALOG: Record<NodeKind, CatalogEntry> = {
  client: {
    kind: "client",
    label: "Client",
    category: "Edge",
    description: "A browser, mobile app or another service that starts a request.",
    icon: Monitor,
    defaultProps: { replicas: 1 },
  },
  cdn: {
    kind: "cdn",
    label: "CDN",
    category: "Edge",
    description: "Caches static assets close to users and absorbs traffic at the edge.",
    icon: Globe,
    defaultProps: { replicas: 1 },
  },
  "load-balancer": {
    kind: "load-balancer",
    label: "Load balancer",
    category: "Edge",
    description: "Spreads requests across healthy instances of a service.",
    icon: Split,
    defaultProps: { replicas: 2 },
  },
  "reverse-proxy": {
    kind: "reverse-proxy",
    label: "Reverse proxy",
    category: "Edge",
    description: "Terminates TLS, routes requests and can enforce rate limits.",
    icon: ArrowLeftRight,
    defaultProps: { replicas: 1, rateLimited: false },
  },
  "api-gateway": {
    kind: "api-gateway",
    label: "API gateway",
    category: "Edge",
    description: "Authenticates, rate-limits and routes API traffic to services.",
    icon: DoorOpen,
    defaultProps: { replicas: 1, authRequired: false, rateLimited: false },
  },
  backend: {
    kind: "backend",
    label: "Backend service",
    category: "Compute",
    description: "Application logic, usually stateless and horizontally scalable.",
    icon: Server,
    defaultProps: { replicas: 1, authRequired: false },
  },
  "auth-service": {
    kind: "auth-service",
    label: "Auth service",
    category: "Compute",
    description: "Issues and verifies credentials, sessions and tokens.",
    icon: KeyRound,
    defaultProps: { replicas: 1 },
  },
  worker: {
    kind: "worker",
    label: "Worker",
    category: "Compute",
    description: "Processes background jobs asynchronously, off the request path.",
    icon: Cog,
    defaultProps: { replicas: 1 },
  },
  database: {
    kind: "database",
    label: "Database",
    category: "Data",
    description: "Durable relational or document storage for application records.",
    icon: Database,
    defaultProps: { replicas: 1, stateful: true, backupEnabled: false },
  },
  cache: {
    kind: "cache",
    label: "Cache",
    category: "Data",
    description: "In-memory storage that shortens reads and takes load off the database.",
    icon: MemoryStick,
    defaultProps: { replicas: 1, stateful: true, technology: "Redis" },
  },
  queue: {
    kind: "queue",
    label: "Queue or broker",
    category: "Data",
    description: "Buffers work between producers and consumers, and absorbs bursts.",
    icon: ListOrdered,
    defaultProps: { replicas: 1, stateful: true },
  },
  "object-storage": {
    kind: "object-storage",
    label: "Object storage",
    category: "Data",
    description: "Stores files, documents and model weights as durable objects.",
    icon: HardDrive,
    defaultProps: { replicas: 1, stateful: true },
  },
  "vector-db": {
    kind: "vector-db",
    label: "Vector database",
    category: "AI infrastructure",
    description: "Indexes embeddings for semantic search and retrieval.",
    icon: Network,
    defaultProps: { replicas: 1, stateful: true, backupEnabled: false },
  },
  "llm-gateway": {
    kind: "llm-gateway",
    label: "LLM gateway",
    category: "AI infrastructure",
    description: "Brokers model calls, with quotas, retries and fallback providers.",
    icon: Waypoints,
    defaultProps: { replicas: 1, rateLimited: false, technology: "LiteLLM" },
  },
  "inference-server": {
    kind: "inference-server",
    label: "Inference server",
    category: "AI infrastructure",
    description: "Runs a model on GPU hardware and serves completions.",
    icon: Cpu,
    defaultProps: { replicas: 1, autoscaling: false, technology: "vLLM" },
  },
  monitoring: {
    kind: "monitoring",
    label: "Monitoring",
    category: "Operations",
    description: "Collects metrics, logs and traces, and raises alerts.",
    icon: Activity,
    defaultProps: { replicas: 1 },
  },
  "external-service": {
    kind: "external-service",
    label: "External service",
    category: "External",
    description: "A third-party API or model provider outside your trust boundary.",
    icon: Cloud,
    defaultProps: { replicas: 1 },
  },
}

export const CATEGORY_ORDER: NodeCategory[] = [
  "Edge",
  "Compute",
  "Data",
  "AI infrastructure",
  "Operations",
  "External",
]

export const GROUP_CATALOG: Record<
  GroupType,
  { type: GroupType; label: string; description: string }
> = {
  vpc: {
    type: "vpc",
    label: "VPC",
    description: "A private network boundary.",
  },
  "kubernetes-cluster": {
    type: "kubernetes-cluster",
    label: "Kubernetes cluster",
    description: "A scheduled compute boundary.",
  },
  region: {
    type: "region",
    label: "Region",
    description: "A geographic deployment boundary.",
  },
  "public-zone": {
    type: "public-zone",
    label: "Public zone",
    description: "Internet-reachable resources. Datastores here are exposed.",
  },
  "private-zone": {
    type: "private-zone",
    label: "Private zone",
    description: "Resources that must not be reached directly from the internet.",
  },
}

export const nodeCatalogList = Object.values(CATALOG)
