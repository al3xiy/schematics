import type { ScaleTier, Graph } from "@/lib/graph/schema"
import {
  buildArchitecture,
  buildErd,
  buildFlowchart,
  buildSequence,
  type ArchitectureSpec,
  type ErdiSpec,
  type FlowchartSpec,
  type SequenceSpec,
} from "./builders"

export interface DiagramPreset {
  id: string
  title: string
  description: string
  tier: ScaleTier
  build: () => Graph
}

export type DiagramCodeTypeId =
  | "flowchart"
  | "cloud-architecture"
  | "bpmn"
  | "entity-relationship"
  | "sequence"
  | "freeform"

export const DIAGRAM_CODE_TYPES: {
  id: DiagramCodeTypeId
  title: string
  description: string
}[] = [
  {
    id: "flowchart",
    title: "Flow Chart",
    description: "Visualize process and logic flows",
  },
  {
    id: "cloud-architecture",
    title: "Cloud Architecture",
    description: "Visualize your infrastructure",
  },
  {
    id: "bpmn",
    title: "BPMN",
    description: "Visualize business processes with swimlanes",
  },
  {
    id: "entity-relationship",
    title: "Entity Relationship",
    description: "Visualize data models",
  },
  {
    id: "sequence",
    title: "Sequence",
    description: "Visualize system flow and interactions",
  },
  {
    id: "freeform",
    title: "Freeform",
    description: "Draw freely or generate with AI",
  },
]

const bugTriageSpec: FlowchartSpec = {
  title: "Bug triage flow",
  groups: [
    { id: "bug-path", label: "BUG PATH", color: "red" },
    { id: "feature-path", label: "FEATURE PATH", color: "green" },
  ],
  nodes: [
    { id: "issue-type", label: "Issue type?", shape: "diamond", color: "white" },
    { id: "bug", label: "Bug", group: "bug-path", color: "red" },
    { id: "duplicate", label: "Duplicate?", shape: "diamond", group: "bug-path" },
    { id: "mark-duplicate", label: "Mark duplicate", group: "bug-path", color: "red" },
    { id: "has-repro", label: "Has repro?", shape: "diamond", group: "bug-path" },
    { id: "ask-repro", label: "Ask for repro", group: "bug-path", color: "red" },
    { id: "feature", label: "Feature", group: "feature-path", color: "green" },
    { id: "can-repackage", label: "Can repackage?", shape: "diamond", group: "feature-path" },
    { id: "well-specced", label: "Well specced?", shape: "diamond", group: "feature-path" },
    { id: "deliver", label: "Deliver as package", group: "feature-path", color: "green" },
  ],
  edges: [
    { from: "issue-type", to: "bug", label: "Bug", color: "red" },
    { from: "issue-type", to: "feature", label: "Feature", color: "green" },
    { from: "bug", to: "duplicate" },
    { from: "duplicate", to: "mark-duplicate", label: "Yes" },
    { from: "duplicate", to: "has-repro", label: "No" },
    { from: "has-repro", to: "ask-repro", label: "No" },
    { from: "feature", to: "can-repackage" },
    { from: "can-repackage", to: "well-specced", label: "No" },
    { from: "can-repackage", to: "deliver", label: "Yes" },
    { from: "well-specced", to: "deliver", label: "Yes" },
  ],
}

const cloudArchitectureSpec: ArchitectureSpec = {
  title: "Cloud web architecture",
  groups: [
    { id: "vpc-subnet", type: "vpc", label: "VPC Subnet", color: "white" },
    {
      id: "main-server",
      label: "Main Server",
      parentId: "vpc-subnet",
      color: "blue",
    },
    {
      id: "compute-nodes",
      label: "Compute Nodes",
      parentId: "vpc-subnet",
      color: "orange",
    },
  ],
  nodes: [
    { id: "api-gateway", kind: "api-gateway", label: "API Gateway", color: "blue" },
    {
      id: "lambda",
      kind: "backend",
      label: "Lambda",
      color: "orange",
      technology: "AWS Lambda",
    },
    {
      id: "s3",
      kind: "object-storage",
      label: "S3",
      color: "green",
      technology: "Amazon S3",
    },
    {
      id: "server",
      kind: "backend",
      label: "Server",
      parentId: "main-server",
      color: "orange",
    },
    {
      id: "data",
      kind: "database",
      label: "Data",
      parentId: "main-server",
      color: "green",
      technology: "PostgreSQL",
    },
    {
      id: "queue",
      kind: "queue",
      label: "Queue",
      parentId: "vpc-subnet",
      color: "red",
      technology: "SQS",
    },
    {
      id: "worker1",
      kind: "worker",
      label: "Worker 1",
      parentId: "compute-nodes",
      color: "orange",
    },
    {
      id: "worker2",
      kind: "worker",
      label: "Worker 2",
      parentId: "compute-nodes",
      color: "orange",
    },
    {
      id: "worker3",
      kind: "worker",
      label: "Worker 3",
      parentId: "compute-nodes",
      color: "orange",
    },
    {
      id: "analytics",
      kind: "monitoring",
      label: "Analytics",
      color: "purple",
    },
  ],
  edges: [
    { from: "api-gateway", to: "lambda", label: "invoke" },
    { from: "lambda", to: "s3", label: "store" },
    { from: "lambda", to: "server", label: "process" },
    { from: "server", to: "data", protocol: "sql", label: "query" },
    { from: "server", to: "queue", protocol: "amqp", async: true, label: "enqueue" },
    { from: "queue", to: "worker1", protocol: "amqp", async: true },
    { from: "queue", to: "worker2", protocol: "amqp", async: true },
    { from: "queue", to: "worker3", protocol: "amqp", async: true },
    { from: "worker1", to: "analytics", label: "metrics" },
    { from: "worker2", to: "analytics", label: "metrics" },
    { from: "worker3", to: "analytics", label: "metrics" },
  ],
}

const bpmnSpec: FlowchartSpec = {
  title: "BPMN order fulfilment",
  groups: [
    { id: "customer-pool", label: "Customer", color: "blue" },
    { id: "operations-pool", label: "Operations", color: "orange" },
  ],
  nodes: [
    { id: "start", label: "Start", shape: "start", group: "customer-pool", color: "blue" },
    { id: "order", label: "Place order", group: "customer-pool", color: "blue" },
    { id: "check", label: "Check stock", group: "operations-pool", color: "orange" },
    { id: "stock", label: "In stock?", shape: "diamond", group: "operations-pool" },
    { id: "ship", label: "Ship order", group: "operations-pool", color: "orange" },
    { id: "backorder", label: "Create backorder", group: "operations-pool", color: "orange" },
    { id: "notify", label: "Notify customer", group: "customer-pool", color: "blue" },
    { id: "end", label: "Complete", shape: "start", group: "customer-pool", color: "blue" },
  ],
  edges: [
    { from: "start", to: "order" },
    { from: "order", to: "check" },
    { from: "check", to: "stock" },
    { from: "stock", to: "ship", label: "Yes" },
    { from: "stock", to: "backorder", label: "No" },
    { from: "ship", to: "notify" },
    { from: "backorder", to: "notify" },
    { from: "notify", to: "end" },
  ],
}

const bankingErdSpec: ErdiSpec = {
  title: "Banking application data model",
  tables: [
    {
      id: "banks",
      name: "banks",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "name", type: "string" },
      ],
    },
    {
      id: "branches",
      name: "branches",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "bankId", type: "string", key: "fk" },
        { name: "address", type: "string" },
      ],
    },
    {
      id: "loanOfficers",
      name: "loanOfficers",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "name", type: "string" },
        { name: "branchId", type: "string", key: "fk" },
      ],
    },
    {
      id: "alertTypes",
      name: "alertTypes",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "name", type: "string" },
      ],
    },
    {
      id: "users",
      name: "users",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "branchId", type: "string", key: "fk" },
        { name: "name", type: "string" },
        { name: "email", type: "string" },
        { name: "accountId", type: "string", key: "fk" },
      ],
    },
    {
      id: "balances",
      name: "balances",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "amount", type: "decimal" },
      ],
    },
    {
      id: "alerts",
      name: "alerts",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "userId", type: "string", key: "fk" },
        { name: "typeId", type: "string", key: "fk" },
      ],
    },
    {
      id: "accounts",
      name: "accounts",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "userId", type: "string", key: "fk" },
        { name: "balanceId", type: "string", key: "fk" },
      ],
    },
    {
      id: "transactionTypes",
      name: "transactionTypes",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "name", type: "string" },
      ],
    },
    {
      id: "cardTypes",
      name: "cardTypes",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "name", type: "string" },
      ],
    },
    {
      id: "loans",
      name: "loans",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "accountId", type: "string", key: "fk" },
        { name: "loanOfficerId", type: "string", key: "fk" },
        { name: "amount", type: "decimal" },
      ],
    },
    {
      id: "payments",
      name: "payments",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "accountId", type: "string", key: "fk" },
        { name: "amount", type: "decimal" },
        { name: "recipientId", type: "string", key: "fk" },
      ],
    },
    {
      id: "transactions",
      name: "transactions",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "accountId", type: "string", key: "fk" },
        { name: "typeId", type: "string", key: "fk" },
        { name: "amount", type: "decimal" },
      ],
    },
    {
      id: "cards",
      name: "cards",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "accountId", type: "string", key: "fk" },
        { name: "typeId", type: "string", key: "fk" },
      ],
    },
  ],
  relations: [
    { from: "banks", to: "branches" },
    { from: "branches", to: "loanOfficers" },
    { from: "branches", to: "users" },
    { from: "users", to: "alerts" },
    { from: "alertTypes", to: "alerts" },
    { from: "users", to: "accounts" },
    { from: "accounts", to: "balances" },
    { from: "accounts", to: "transactions" },
    { from: "transactionTypes", to: "transactions" },
    { from: "accounts", to: "cards" },
    { from: "cardTypes", to: "cards" },
    { from: "accounts", to: "loans" },
    { from: "loanOfficers", to: "loans" },
    { from: "accounts", to: "payments" },
  ],
}

const loginSequenceSpec: SequenceSpec = {
  title: "User login sequence",
  participants: [
    { id: "browser", label: "Browser", color: "blue" },
    { id: "web", label: "Web app", color: "blue" },
    { id: "auth", label: "Better Auth", color: "orange" },
    { id: "db", label: "Postgres", color: "green" },
  ],
  messages: [
    { from: "browser", to: "web", label: "POST /sign-in" },
    { from: "web", to: "auth", label: "verify credentials" },
    { from: "auth", to: "db", label: "find account" },
    { from: "db", to: "auth", label: "account + password hash", dashed: true },
    { from: "auth", to: "web", label: "session cookie", dashed: true },
    { from: "web", to: "browser", label: "redirect /dashboard", dashed: true },
  ],
}

const paymentSequenceSpec: SequenceSpec = {
  title: "Payment flow sequence",
  participants: [
    { id: "client", label: "Client", color: "blue" },
    { id: "api", label: "Checkout API", color: "blue" },
    { id: "provider", label: "Payment provider", color: "orange" },
    { id: "queue", label: "Event queue", color: "green" },
    { id: "worker", label: "Fulfilment worker", color: "blue" },
  ],
  messages: [
    { from: "client", to: "api", label: "create payment" },
    { from: "api", to: "provider", label: "charge card" },
    { from: "provider", to: "api", label: "payment confirmed", dashed: true },
    { from: "api", to: "queue", label: "payment.succeeded" },
    { from: "queue", to: "worker", label: "consume event" },
    { from: "api", to: "client", label: "201 Created", dashed: true },
  ],
}

const apiSequenceSpec: SequenceSpec = {
  title: "API request sequence",
  participants: [
    { id: "client", label: "Client", color: "blue" },
    { id: "gateway", label: "API Gateway", color: "blue" },
    { id: "service", label: "Service", color: "blue" },
    { id: "cache", label: "Cache", color: "green" },
    { id: "db", label: "Database", color: "green" },
  ],
  messages: [
    { from: "client", to: "gateway", label: "GET /items" },
    { from: "gateway", to: "service", label: "route request" },
    { from: "service", to: "cache", label: "get key" },
    { from: "cache", to: "service", label: "miss", dashed: true },
    { from: "service", to: "db", label: "select items", dashed: false },
    { from: "db", to: "service", label: "rows", dashed: true },
    { from: "service", to: "cache", label: "set key" },
    { from: "service", to: "client", label: "200 OK", dashed: true },
  ],
}

const ecommerceErdSpec: ErdiSpec = {
  title: "eCommerce website data model",
  tables: [
    {
      id: "customers",
      name: "customers",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "name", type: "string" },
        { name: "email", type: "string" },
      ],
    },
    {
      id: "addresses",
      name: "addresses",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "customerId", type: "string", key: "fk" },
        { name: "line1", type: "string" },
        { name: "city", type: "string" },
      ],
    },
    {
      id: "orders",
      name: "orders",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "customerId", type: "string", key: "fk" },
        { name: "status", type: "string" },
        { name: "total", type: "decimal" },
      ],
    },
    {
      id: "orderItems",
      name: "orderItems",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "orderId", type: "string", key: "fk" },
        { name: "productId", type: "string", key: "fk" },
        { name: "quantity", type: "int" },
      ],
    },
    {
      id: "products",
      name: "products",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "categoryId", type: "string", key: "fk" },
        { name: "name", type: "string" },
        { name: "price", type: "decimal" },
      ],
    },
    {
      id: "categories",
      name: "categories",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "name", type: "string" },
      ],
    },
    {
      id: "payments",
      name: "payments",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "orderId", type: "string", key: "fk" },
        { name: "amount", type: "decimal" },
        { name: "provider", type: "string" },
      ],
    },
    {
      id: "reviews",
      name: "reviews",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "productId", type: "string", key: "fk" },
        { name: "customerId", type: "string", key: "fk" },
        { name: "rating", type: "int" },
      ],
    },
  ],
  relations: [
    { from: "customers", to: "addresses" },
    { from: "customers", to: "orders" },
    { from: "orders", to: "orderItems" },
    { from: "products", to: "orderItems" },
    { from: "categories", to: "products" },
    { from: "orders", to: "payments" },
    { from: "products", to: "reviews" },
    { from: "customers", to: "reviews" },
  ],
}

const helpDeskErdSpec: ErdiSpec = {
  title: "IT help desk software data model",
  tables: [
    {
      id: "users",
      name: "users",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "name", type: "string" },
        { name: "email", type: "string" },
        { name: "role", type: "string" },
      ],
    },
    {
      id: "tickets",
      name: "tickets",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "title", type: "string" },
        { name: "status", type: "string" },
        { name: "priority", type: "string" },
        { name: "requesterId", type: "string", key: "fk" },
        { name: "assigneeId", type: "string", key: "fk" },
        { name: "categoryId", type: "string", key: "fk" },
      ],
    },
    {
      id: "categories",
      name: "categories",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "name", type: "string" },
      ],
    },
    {
      id: "comments",
      name: "comments",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "ticketId", type: "string", key: "fk" },
        { name: "authorId", type: "string", key: "fk" },
        { name: "body", type: "text" },
      ],
    },
    {
      id: "attachments",
      name: "attachments",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "ticketId", type: "string", key: "fk" },
        { name: "filename", type: "string" },
        { name: "url", type: "string" },
      ],
    },
    {
      id: "articles",
      name: "knowledgeBase",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "title", type: "string" },
        { name: "body", type: "text" },
      ],
    },
  ],
  relations: [
    { from: "users", to: "tickets" },
    { from: "categories", to: "tickets" },
    { from: "tickets", to: "comments" },
    { from: "users", to: "comments" },
    { from: "tickets", to: "attachments" },
  ],
}

const videoErdSpec: ErdiSpec = {
  title: "Video streaming app data model",
  tables: [
    {
      id: "users",
      name: "users",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "email", type: "string" },
        { name: "name", type: "string" },
      ],
    },
    {
      id: "subscriptions",
      name: "subscriptions",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "userId", type: "string", key: "fk" },
        { name: "planId", type: "string", key: "fk" },
        { name: "status", type: "string" },
      ],
    },
    {
      id: "plans",
      name: "plans",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "name", type: "string" },
        { name: "price", type: "decimal" },
      ],
    },
    {
      id: "videos",
      name: "videos",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "title", type: "string" },
        { name: "genreId", type: "string", key: "fk" },
        { name: "duration", type: "int" },
      ],
    },
    {
      id: "genres",
      name: "genres",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "name", type: "string" },
      ],
    },
    {
      id: "watchHistory",
      name: "watchHistory",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "userId", type: "string", key: "fk" },
        { name: "videoId", type: "string", key: "fk" },
        { name: "progress", type: "int" },
      ],
    },
    {
      id: "playlists",
      name: "playlists",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "userId", type: "string", key: "fk" },
        { name: "name", type: "string" },
      ],
    },
  ],
  relations: [
    { from: "users", to: "subscriptions" },
    { from: "plans", to: "subscriptions" },
    { from: "genres", to: "videos" },
    { from: "users", to: "watchHistory" },
    { from: "videos", to: "watchHistory" },
    { from: "users", to: "playlists" },
  ],
}

const calendarErdSpec: ErdiSpec = {
  title: "Calendar booking app data model",
  tables: [
    {
      id: "users",
      name: "users",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "name", type: "string" },
        { name: "email", type: "string" },
        { name: "timezone", type: "string" },
      ],
    },
    {
      id: "calendars",
      name: "calendars",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "userId", type: "string", key: "fk" },
        { name: "name", type: "string" },
      ],
    },
    {
      id: "events",
      name: "events",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "calendarId", type: "string", key: "fk" },
        { name: "title", type: "string" },
        { name: "startsAt", type: "timestamp" },
        { name: "endsAt", type: "timestamp" },
      ],
    },
    {
      id: "bookings",
      name: "bookings",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "eventId", type: "string", key: "fk" },
        { name: "guestEmail", type: "string" },
        { name: "status", type: "string" },
      ],
    },
    {
      id: "attendees",
      name: "attendees",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "eventId", type: "string", key: "fk" },
        { name: "email", type: "string" },
      ],
    },
    {
      id: "availability",
      name: "availability",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "userId", type: "string", key: "fk" },
        { name: "weekday", type: "int" },
        { name: "startTime", type: "string" },
        { name: "endTime", type: "string" },
      ],
    },
  ],
  relations: [
    { from: "users", to: "calendars" },
    { from: "calendars", to: "events" },
    { from: "events", to: "bookings" },
    { from: "events", to: "attendees" },
    { from: "users", to: "availability" },
  ],
}

const energyErdSpec: ErdiSpec = {
  title: "Energy tracking application data model",
  tables: [
    {
      id: "users",
      name: "users",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "email", type: "string" },
        { name: "name", type: "string" },
      ],
    },
    {
      id: "homes",
      name: "homes",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "userId", type: "string", key: "fk" },
        { name: "address", type: "string" },
        { name: "tariffId", type: "string", key: "fk" },
      ],
    },
    {
      id: "devices",
      name: "devices",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "homeId", type: "string", key: "fk" },
        { name: "name", type: "string" },
        { name: "type", type: "string" },
      ],
    },
    {
      id: "readings",
      name: "readings",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "deviceId", type: "string", key: "fk" },
        { name: "kwh", type: "decimal" },
        { name: "recordedAt", type: "timestamp" },
      ],
    },
    {
      id: "tariffs",
      name: "tariffs",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "name", type: "string" },
        { name: "rate", type: "decimal" },
      ],
    },
    {
      id: "bills",
      name: "bills",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "homeId", type: "string", key: "fk" },
        { name: "period", type: "string" },
        { name: "amount", type: "decimal" },
      ],
    },
  ],
  relations: [
    { from: "users", to: "homes" },
    { from: "tariffs", to: "homes" },
    { from: "homes", to: "devices" },
    { from: "devices", to: "readings" },
    { from: "homes", to: "bills" },
  ],
}

const socialErdSpec: ErdiSpec = {
  title: "Social network app data model",
  tables: [
    {
      id: "users",
      name: "users",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "handle", type: "string" },
        { name: "name", type: "string" },
        { name: "bio", type: "string" },
      ],
    },
    {
      id: "posts",
      name: "posts",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "authorId", type: "string", key: "fk" },
        { name: "body", type: "text" },
        { name: "createdAt", type: "timestamp" },
      ],
    },
    {
      id: "comments",
      name: "comments",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "postId", type: "string", key: "fk" },
        { name: "authorId", type: "string", key: "fk" },
        { name: "body", type: "text" },
      ],
    },
    {
      id: "likes",
      name: "likes",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "postId", type: "string", key: "fk" },
        { name: "userId", type: "string", key: "fk" },
      ],
    },
    {
      id: "follows",
      name: "follows",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "followerId", type: "string", key: "fk" },
        { name: "followingId", type: "string", key: "fk" },
      ],
    },
    {
      id: "messages",
      name: "messages",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "senderId", type: "string", key: "fk" },
        { name: "recipientId", type: "string", key: "fk" },
        { name: "body", type: "text" },
      ],
    },
  ],
  relations: [
    { from: "users", to: "posts" },
    { from: "posts", to: "comments" },
    { from: "users", to: "comments" },
    { from: "posts", to: "likes" },
    { from: "users", to: "likes" },
    { from: "users", to: "follows" },
  ],
}

const libraryErdSpec: ErdiSpec = {
  title: "Library management data model",
  tables: [
    {
      id: "members",
      name: "members",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "name", type: "string" },
        { name: "email", type: "string" },
      ],
    },
    {
      id: "books",
      name: "books",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "title", type: "string" },
        { name: "authorId", type: "string", key: "fk" },
        { name: "isbn", type: "string" },
      ],
    },
    {
      id: "authors",
      name: "authors",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "name", type: "string" },
      ],
    },
    {
      id: "loans",
      name: "loans",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "bookId", type: "string", key: "fk" },
        { name: "memberId", type: "string", key: "fk" },
        { name: "dueAt", type: "timestamp" },
      ],
    },
    {
      id: "fines",
      name: "fines",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "loanId", type: "string", key: "fk" },
        { name: "amount", type: "decimal" },
      ],
    },
  ],
  relations: [
    { from: "authors", to: "books" },
    { from: "books", to: "loans" },
    { from: "members", to: "loans" },
    { from: "loans", to: "fines" },
  ],
}

const hospitalErdSpec: ErdiSpec = {
  title: "Hospital management data model",
  tables: [
    {
      id: "patients",
      name: "patients",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "name", type: "string" },
        { name: "dob", type: "date" },
      ],
    },
    {
      id: "doctors",
      name: "doctors",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "name", type: "string" },
        { name: "specialty", type: "string" },
      ],
    },
    {
      id: "appointments",
      name: "appointments",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "patientId", type: "string", key: "fk" },
        { name: "doctorId", type: "string", key: "fk" },
        { name: "startsAt", type: "timestamp" },
      ],
    },
    {
      id: "prescriptions",
      name: "prescriptions",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "appointmentId", type: "string", key: "fk" },
        { name: "notes", type: "text" },
      ],
    },
    {
      id: "invoices",
      name: "invoices",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "patientId", type: "string", key: "fk" },
        { name: "amount", type: "decimal" },
      ],
    },
  ],
  relations: [
    { from: "patients", to: "appointments" },
    { from: "doctors", to: "appointments" },
    { from: "appointments", to: "prescriptions" },
    { from: "patients", to: "invoices" },
  ],
}

const restaurantErdSpec: ErdiSpec = {
  title: "Restaurant ordering data model",
  tables: [
    {
      id: "customers",
      name: "customers",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "name", type: "string" },
        { name: "phone", type: "string" },
      ],
    },
    {
      id: "menuItems",
      name: "menuItems",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "name", type: "string" },
        { name: "price", type: "decimal" },
      ],
    },
    {
      id: "orders",
      name: "orders",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "customerId", type: "string", key: "fk" },
        { name: "status", type: "string" },
      ],
    },
    {
      id: "orderItems",
      name: "orderItems",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "orderId", type: "string", key: "fk" },
        { name: "menuItemId", type: "string", key: "fk" },
        { name: "quantity", type: "int" },
      ],
    },
    {
      id: "tables",
      name: "tables",
      columns: [
        { name: "id", type: "string", key: "pk" },
        { name: "seats", type: "int" },
      ],
    },
  ],
  relations: [
    { from: "customers", to: "orders" },
    { from: "orders", to: "orderItems" },
    { from: "menuItems", to: "orderItems" },
  ],
}

const orderFulfilmentSpec: FlowchartSpec = {
  title: "Order fulfilment flow",
  groups: [
    { id: "storefront", label: "STOREFRONT", color: "blue" },
    { id: "ops", label: "OPERATIONS", color: "orange" },
  ],
  nodes: [
    { id: "start", label: "Order placed", shape: "start", group: "storefront", color: "blue" },
    { id: "validate", label: "Validate payment", group: "storefront", color: "blue" },
    { id: "paid", label: "Payment OK?", shape: "diamond", group: "storefront" },
    { id: "fail", label: "Retry payment", group: "storefront", color: "red" },
    { id: "pick", label: "Pick & pack", group: "ops", color: "orange" },
    { id: "dispatch", label: "Dispatch shipment", group: "ops", color: "orange" },
    { id: "notify", label: "Notify customer", group: "storefront", color: "blue" },
    { id: "done", label: "Complete", shape: "start", group: "storefront", color: "green" },
  ],
  edges: [
    { from: "start", to: "validate" },
    { from: "validate", to: "paid" },
    { from: "paid", to: "pick", label: "Yes" },
    { from: "paid", to: "fail", label: "No" },
    { from: "fail", to: "validate", label: "retry" },
    { from: "pick", to: "dispatch" },
    { from: "dispatch", to: "notify" },
    { from: "notify", to: "done" },
  ],
}

const onboardingSpec: FlowchartSpec = {
  title: "Customer onboarding flow",
  groups: [
    { id: "signup", label: "SIGNUP", color: "blue" },
    { id: "activation", label: "ACTIVATION", color: "green" },
  ],
  nodes: [
    { id: "start", label: "Visit landing page", shape: "start", group: "signup", color: "blue" },
    { id: "signup", label: "Create account", group: "signup", color: "blue" },
    { id: "verify", label: "Verify email", group: "signup", color: "blue" },
    { id: "verified", label: "Verified?", shape: "diamond", group: "signup" },
    { id: "resend", label: "Resend email", group: "signup", color: "orange" },
    { id: "workspace", label: "Create workspace", group: "activation", color: "green" },
    { id: "invite", label: "Invite team", group: "activation", color: "green" },
    { id: "done", label: "Onboarded", shape: "start", group: "activation", color: "green" },
  ],
  edges: [
    { from: "start", to: "signup" },
    { from: "signup", to: "verify" },
    { from: "verify", to: "verified" },
    { from: "verified", to: "workspace", label: "Yes" },
    { from: "verified", to: "resend", label: "No" },
    { from: "resend", to: "verify" },
    { from: "workspace", to: "invite" },
    { from: "invite", to: "done" },
  ],
}

const moderationSpec: FlowchartSpec = {
  title: "Content moderation flow",
  groups: [
    { id: "intake", label: "INTAKE", color: "blue" },
    { id: "decision", label: "DECISION", color: "orange" },
  ],
  nodes: [
    { id: "start", label: "Content submitted", shape: "start", group: "intake", color: "blue" },
    { id: "scan", label: "Run automated scan", group: "intake", color: "blue" },
    { id: "flagged", label: "Flagged?", shape: "diamond", group: "decision" },
    { id: "publish", label: "Publish content", group: "decision", color: "green" },
    { id: "review", label: "Human review", group: "decision", color: "orange" },
    { id: "remove", label: "Remove content", group: "decision", color: "red" },
    { id: "appeal", label: "Notify author", group: "decision", color: "blue" },
  ],
  edges: [
    { from: "start", to: "scan" },
    { from: "scan", to: "flagged" },
    { from: "flagged", to: "publish", label: "No" },
    { from: "flagged", to: "review", label: "Yes" },
    { from: "review", to: "remove", label: "Violation" },
    { from: "review", to: "publish", label: "OK" },
    { from: "remove", to: "appeal" },
  ],
}

const serverlessArchitectureSpec: ArchitectureSpec = {
  title: "Serverless API architecture",
  nodes: [
    { id: "client", kind: "client", label: "Client", color: "blue" },
    { id: "gateway", kind: "api-gateway", label: "API Gateway", color: "blue" },
    {
      id: "lambda",
      kind: "backend",
      label: "Lambda handler",
      color: "orange",
      technology: "AWS Lambda",
    },
    {
      id: "db",
      kind: "database",
      label: "DynamoDB",
      color: "green",
      technology: "DynamoDB",
    },
    { id: "storage", kind: "object-storage", label: "S3", color: "green" },
    { id: "queue", kind: "queue", label: "SQS Queue", color: "orange" },
    { id: "worker", kind: "worker", label: "Processor", color: "orange" },
  ],
  edges: [
    { from: "client", to: "gateway", label: "https" },
    { from: "gateway", to: "lambda", label: "invoke" },
    { from: "lambda", to: "db", protocol: "tcp", label: "read/write" },
    { from: "lambda", to: "storage", label: "objects" },
    { from: "lambda", to: "queue", async: true, protocol: "amqp", label: "events" },
    { from: "queue", to: "worker", async: true, protocol: "amqp" },
  ],
}

const eventOrdersSpec: ArchitectureSpec = {
  title: "Event-driven orders architecture",
  nodes: [
    { id: "client", kind: "client", label: "Storefront", color: "blue" },
    { id: "gateway", kind: "api-gateway", label: "API Gateway", color: "blue" },
    { id: "orders", kind: "backend", label: "Order service", color: "blue" },
    { id: "broker", kind: "queue", label: "Order events", color: "orange", technology: "Kafka" },
    { id: "payments", kind: "worker", label: "Payment worker", color: "orange" },
    { id: "inventory", kind: "worker", label: "Inventory worker", color: "orange" },
    { id: "db", kind: "database", label: "Orders DB", color: "green", technology: "Postgres" },
    { id: "provider", kind: "external-service", label: "Stripe", color: "orange" },
    { id: "email", kind: "email", label: "Email service", color: "orange", technology: "Resend" },
  ],
  edges: [
    { from: "client", to: "gateway", label: "checkout" },
    { from: "gateway", to: "orders", label: "create order" },
    { from: "orders", to: "db", protocol: "sql", label: "save" },
    { from: "orders", to: "broker", async: true, protocol: "kafka", label: "order.created" },
    { from: "broker", to: "payments", async: true, protocol: "kafka" },
    { from: "broker", to: "inventory", async: true, protocol: "kafka" },
    { from: "payments", to: "provider", label: "charge" },
    { from: "payments", to: "email", label: "receipt" },
  ],
}

function preset(
  id: string,
  title: string,
  description: string,
  build: () => Graph,
  tier: ScaleTier = "prototype",
): DiagramPreset {
  return { id, title, description, tier, build }
}

function catalogPreset(
  category: CatalogCategoryId,
  id: string,
  title: string,
  description: string,
  build: () => Graph,
  tier: ScaleTier = "prototype",
): DiagramPreset & { category: CatalogCategoryId } {
  return { ...preset(id, title, description, build, tier), category }
}

export const CATALOG_CATEGORIES = [
  {
    id: "data-models",
    title: "Data Model Examples",
    description: "10+ data model examples",
  },
  {
    id: "flows",
    title: "Flow Diagram Examples",
    description: "10+ flow diagram examples",
  },
  {
    id: "architecture",
    title: "Architecture Diagram Examples",
    description: "30+ architecture diagram examples",
  },
  {
    id: "sequence",
    title: "Sequence Diagram Examples",
    description: "10+ sequence diagram examples",
  },
] as const

export type CatalogCategoryId = (typeof CATALOG_CATEGORIES)[number]["id"]

export const CATALOG_EXAMPLES: (DiagramPreset & { category: CatalogCategoryId })[] = [
  catalogPreset("data-models", "banking-application-data-model", "Banking application data model", "Entity relationship diagram", () => buildErd(bankingErdSpec), "10k"),
  catalogPreset("data-models", "ecommerce-website-data-model", "eCommerce website data model", "Entity relationship diagram", () => buildErd(ecommerceErdSpec), "10k"),
  catalogPreset("data-models", "it-help-desk-software-data-model", "IT help desk software data model", "Entity relationship diagram", () => buildErd(helpDeskErdSpec), "10k"),
  catalogPreset("data-models", "video-streaming-app-data-model", "Video streaming app data model", "Entity relationship diagram", () => buildErd(videoErdSpec), "10k"),
  catalogPreset("data-models", "calendar-booking-app-data-model", "Calendar booking app data model", "Entity relationship diagram", () => buildErd(calendarErdSpec), "10k"),
  catalogPreset("data-models", "energy-tracking-application-data-model", "Energy tracking application data model", "Entity relationship diagram", () => buildErd(energyErdSpec), "10k"),
  catalogPreset("data-models", "social-network-app-data-model", "Social network app data model", "Entity relationship diagram", () => buildErd(socialErdSpec), "10k"),
  catalogPreset("data-models", "library-management-data-model", "Library management data model", "Entity relationship diagram", () => buildErd(libraryErdSpec), "10k"),
  catalogPreset("data-models", "hospital-management-data-model", "Hospital management data model", "Entity relationship diagram", () => buildErd(hospitalErdSpec), "10k"),
  catalogPreset("data-models", "restaurant-ordering-data-model", "Restaurant ordering data model", "Entity relationship diagram", () => buildErd(restaurantErdSpec), "10k"),

  catalogPreset("flows", "bug-triage-flow", "Bug triage flow", "Flowchart", () => buildFlowchart(bugTriageSpec)),
  catalogPreset("flows", "order-fulfilment-flow", "Order fulfilment flow", "Flowchart", () => buildFlowchart(orderFulfilmentSpec)),
  catalogPreset("flows", "customer-onboarding-flow", "Customer onboarding flow", "Flowchart", () => buildFlowchart(onboardingSpec)),
  catalogPreset("flows", "content-moderation-flow", "Content moderation flow", "Flowchart", () => buildFlowchart(moderationSpec)),

  catalogPreset("architecture", "cloud-web-architecture", "Cloud web architecture", "Architecture diagram", () => buildArchitecture(cloudArchitectureSpec), "10k"),
  catalogPreset("architecture", "serverless-api-architecture", "Serverless API architecture", "Architecture diagram", () => buildArchitecture(serverlessArchitectureSpec), "10k"),
  catalogPreset("architecture", "event-driven-orders-architecture", "Event-driven orders architecture", "Architecture diagram", () => buildArchitecture(eventOrdersSpec), "10k"),

  catalogPreset("sequence", "user-login-sequence", "User login sequence", "Sequence diagram", () => buildSequence(loginSequenceSpec)),
  catalogPreset("sequence", "payment-flow-sequence", "Payment flow sequence", "Sequence diagram", () => buildSequence(paymentSequenceSpec)),
  catalogPreset("sequence", "api-request-sequence", "API request sequence", "Sequence diagram", () => buildSequence(apiSequenceSpec)),

  catalogPreset("flows", "bpmn-order-fulfilment", "BPMN order fulfilment", "BPMN diagram", () => buildFlowchart(bpmnSpec)),
]

export function examplesForCategory(category: CatalogCategoryId) {
  return CATALOG_EXAMPLES.filter((example) => example.category === category)
}

export function getCatalogExample(id: string) {
  return CATALOG_EXAMPLES.find((example) => example.id === id)
}

const freeformSpec: FlowchartSpec = {
  title: "Freeform starter",
  nodes: [
    { id: "idea", label: "Idea", shape: "ellipse", color: "blue" },
    { id: "sketch", label: "Sketch", color: "white" },
    { id: "build", label: "Build", color: "white" },
    { id: "ship", label: "Ship", shape: "ellipse", color: "green" },
  ],
  edges: [
    { from: "idea", to: "sketch", label: "draw" },
    { from: "sketch", to: "build", label: "refine" },
    { from: "build", to: "ship", label: "release" },
  ],
}

export function buildDiagramCodePreset(id: DiagramCodeTypeId): DiagramPreset {
  switch (id) {
    case "flowchart":
      return preset("flowchart", "Flow Chart", "Flowchart", () => buildFlowchart(bugTriageSpec))
    case "cloud-architecture":
      return preset("cloud-architecture", "Cloud Architecture", "Architecture diagram", () => buildArchitecture(cloudArchitectureSpec), "10k")
    case "bpmn":
      return preset("bpmn", "BPMN", "BPMN diagram", () => buildFlowchart(bpmnSpec))
    case "entity-relationship":
      return preset("entity-relationship", "Entity Relationship", "Entity relationship diagram", () => buildErd(bankingErdSpec), "10k")
    case "sequence":
      return preset("sequence", "Sequence", "Sequence diagram", () => buildSequence(loginSequenceSpec))
    case "freeform":
      return preset("freeform", "Freeform", "Freeform diagram", () => buildFlowchart(freeformSpec))
  }
}

export const HERO_ARCHITECTURE_GRAPH = cloudArchitectureSpec
export function buildHeroDiagram(): Graph {
  return buildArchitecture(HERO_ARCHITECTURE_GRAPH)
}
