import {
  Activity,
  ArrowLeftRight,
  Check,
  CircleHelp,
  Clock,
  Cloud,
  Cog,
  Cpu,
  Database,
  DoorOpen,
  Globe,
  HardDrive,
  Inbox,
  KeyRound,
  ListOrdered,
  MemoryStick,
  Monitor,
  Network,
  Play,
  Search,
  Send,
  Server,
  Split,
  User,
  Waypoints,
  Workflow,
  XCircle,
  type LucideIcon,
} from "lucide-react"

import type { ElementColor, GroupType, NodeKind, NodeProps } from "./schema"

export type NodeCategory =
  | "Edge"
  | "Compute"
  | "Data"
  | "AI infrastructure"
  | "Operations"
  | "External"
  | "Flow"

export interface CatalogEntry {
  kind: NodeKind
  label: string
  category: NodeCategory
  description: string
  icon: LucideIcon
  defaultProps: NodeProps
  defaultColor: ElementColor
}

export const CATALOG: Record<NodeKind, CatalogEntry> = {
  client: {
    kind: "client",
    label: "Client",
    category: "Edge",
    description: "A browser, mobile app or another service that starts a request.",
    icon: Monitor,
    defaultProps: { replicas: 1 },
    defaultColor: "blue",
  },
  cdn: {
    kind: "cdn",
    label: "CDN",
    category: "Edge",
    description: "Caches static assets close to users and absorbs traffic at the edge.",
    icon: Globe,
    defaultProps: { replicas: 1 },
    defaultColor: "blue",
  },
  "load-balancer": {
    kind: "load-balancer",
    label: "Load balancer",
    category: "Edge",
    description: "Spreads requests across healthy instances of a service.",
    icon: Split,
    defaultProps: { replicas: 2 },
    defaultColor: "blue",
  },
  "reverse-proxy": {
    kind: "reverse-proxy",
    label: "Reverse proxy",
    category: "Edge",
    description: "Terminates TLS, routes requests and can enforce rate limits.",
    icon: ArrowLeftRight,
    defaultProps: { replicas: 1, rateLimited: false },
    defaultColor: "blue",
  },
  "api-gateway": {
    kind: "api-gateway",
    label: "API gateway",
    category: "Edge",
    description: "Authenticates, rate-limits and routes API traffic to services.",
    icon: DoorOpen,
    defaultProps: { replicas: 1, authRequired: false, rateLimited: false },
    defaultColor: "blue",
  },
  backend: {
    kind: "backend",
    label: "Backend service",
    category: "Compute",
    description: "Application logic, usually stateless and horizontally scalable.",
    icon: Server,
    defaultProps: { replicas: 1, authRequired: false },
    defaultColor: "blue",
  },
  "auth-service": {
    kind: "auth-service",
    label: "Auth service",
    category: "Compute",
    description: "Issues and verifies credentials, sessions and tokens.",
    icon: KeyRound,
    defaultProps: { replicas: 1 },
    defaultColor: "blue",
  },
  worker: {
    kind: "worker",
    label: "Worker",
    category: "Compute",
    description: "Processes background jobs asynchronously, off the request path.",
    icon: Cog,
    defaultProps: { replicas: 1 },
    defaultColor: "blue",
  },
  database: {
    kind: "database",
    label: "Database",
    category: "Data",
    description: "Durable relational or document storage for application records.",
    icon: Database,
    defaultProps: { replicas: 1, stateful: true, backupEnabled: false },
    defaultColor: "green",
  },
  cache: {
    kind: "cache",
    label: "Cache",
    category: "Data",
    description: "In-memory storage that shortens reads and takes load off the database.",
    icon: MemoryStick,
    defaultProps: { replicas: 1, stateful: true, technology: "Redis" },
    defaultColor: "green",
  },
  queue: {
    kind: "queue",
    label: "Queue or broker",
    category: "Data",
    description: "Buffers work between producers and consumers, and absorbs bursts.",
    icon: ListOrdered,
    defaultProps: { replicas: 1, stateful: true },
    defaultColor: "green",
  },
  "object-storage": {
    kind: "object-storage",
    label: "Object storage",
    category: "Data",
    description: "Stores files, documents and model weights as durable objects.",
    icon: HardDrive,
    defaultProps: { replicas: 1, stateful: true },
    defaultColor: "green",
  },
  "vector-db": {
    kind: "vector-db",
    label: "Vector database",
    category: "AI infrastructure",
    description: "Indexes embeddings for semantic search and retrieval.",
    icon: Network,
    defaultProps: { replicas: 1, stateful: true, backupEnabled: false },
    defaultColor: "green",
  },
  "llm-gateway": {
    kind: "llm-gateway",
    label: "LLM gateway",
    category: "AI infrastructure",
    description: "Brokers model calls, with quotas, retries and fallback providers.",
    icon: Waypoints,
    defaultProps: { replicas: 1, rateLimited: false, technology: "LiteLLM" },
    defaultColor: "purple",
  },
  "inference-server": {
    kind: "inference-server",
    label: "Inference server",
    category: "AI infrastructure",
    description: "Runs a model on GPU hardware and serves completions.",
    icon: Cpu,
    defaultProps: { replicas: 1, autoscaling: false, technology: "vLLM" },
    defaultColor: "purple",
  },
  monitoring: {
    kind: "monitoring",
    label: "Monitoring",
    category: "Operations",
    description: "Collects metrics, logs and traces, and raises alerts.",
    icon: Activity,
    defaultProps: { replicas: 1 },
    defaultColor: "purple",
  },
  "external-service": {
    kind: "external-service",
    label: "External service",
    category: "External",
    description: "A third-party API or model provider outside your trust boundary.",
    icon: Cloud,
    defaultProps: { replicas: 1 },
    defaultColor: "orange",
  },
  trigger: {
    kind: "trigger",
    label: "Trigger",
    category: "Operations",
    description: "A cron schedule, webhook or event that starts a workflow.",
    icon: Clock,
    defaultProps: { replicas: 1 },
    defaultColor: "yellow",
  },
  "search-api": {
    kind: "search-api",
    label: "Search API",
    category: "External",
    description: "A third-party search or crawling API such as Serper or Tavily.",
    icon: Search,
    defaultProps: { replicas: 1 },
    defaultColor: "orange",
  },
  "llm-provider": {
    kind: "llm-provider",
    label: "LLM provider",
    category: "External",
    description: "A hosted model provider such as Groq, OpenAI or Anthropic.",
    icon: Cpu,
    defaultProps: { replicas: 1 },
    defaultColor: "orange",
  },
  email: {
    kind: "email",
    label: "Email service",
    category: "External",
    description: "Sends transactional email through a provider such as Resend.",
    icon: Send,
    defaultProps: { replicas: 1 },
    defaultColor: "orange",
  },
  inbox: {
    kind: "inbox",
    label: "Inbox",
    category: "External",
    description: "The destination where a person receives a notification or email.",
    icon: Inbox,
    defaultProps: { replicas: 1 },
    defaultColor: "green",
  },
  start: {
    kind: "start",
    label: "Start",
    category: "Flow",
    description: "The entry point of a flow or process.",
    icon: Play,
    defaultProps: { replicas: 1 },
    defaultColor: "green",
  },
  step: {
    kind: "step",
    label: "Step",
    category: "Flow",
    description: "A normal action in a flow.",
    icon: Workflow,
    defaultProps: { replicas: 1 },
    defaultColor: "blue",
  },
  decision: {
    kind: "decision",
    label: "Decision",
    category: "Flow",
    description: "A yes/no branch in a flow.",
    icon: CircleHelp,
    defaultProps: { replicas: 1 },
    defaultColor: "yellow",
  },
  end: {
    kind: "end",
    label: "End",
    category: "Flow",
    description: "A successful exit point of a flow.",
    icon: Check,
    defaultProps: { replicas: 1 },
    defaultColor: "green",
  },
  failure: {
    kind: "failure",
    label: "Failure",
    category: "Flow",
    description: "An error, expiry or deletion outcome.",
    icon: XCircle,
    defaultProps: { replicas: 1 },
    defaultColor: "red",
  },
  store: {
    kind: "store",
    label: "Data store",
    category: "Flow",
    description: "A database or object store.",
    icon: Database,
    defaultProps: { replicas: 1 },
    defaultColor: "green",
  },
  external: {
    kind: "external",
    label: "External",
    category: "Flow",
    description: "A third-party service outside the app boundary.",
    icon: Cloud,
    defaultProps: { replicas: 1 },
    defaultColor: "orange",
  },
  actor: {
    kind: "actor",
    label: "Actor",
    category: "Flow",
    description: "A person or client that interacts with the system.",
    icon: User,
    defaultProps: { replicas: 1 },
    defaultColor: "white",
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
  container: {
    type: "container",
    label: "Container",
    description: "A labelled area that groups related services, apps or steps.",
  },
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

export const GROUP_DEFAULT_COLOR: ElementColor = "white"

export const ELEMENT_COLOR_HEX: Record<ElementColor, string> = {
  blue: "#4b8df8",
  green: "#35b56f",
  yellow: "#dfb143",
  orange: "#ef8b3c",
  purple: "#a273f5",
  red: "#ef6b6b",
  white: "#c9ced8",
}

export function nodeColor(node: {
  kind: NodeKind
  color?: ElementColor | null
}): ElementColor {
  return node.color ?? CATALOG[node.kind]?.defaultColor ?? "blue"
}

export const nodeCatalogList = Object.values(CATALOG)
