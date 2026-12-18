import type { Diagram } from "./schema"

export const ENCRYPTION_PROMPT =
  "Build a flow chart for an encryption as a service app where people send sensitive images, documents, or video, which are encrypted and shared by link. The app only keeps the content for 24 hours and then deletes it forever. Next.js frontend, Python backend, R2 for object storage, Better Auth for authentication."

export const encryptionDiagram: Diagram = {
  type: "flowchart",
  title: "Encryption as a Service: 24h Expiring Share",
  direction: "right",
  groups: [],
  nodes: [
    {
      id: "sender_opens",
      label: "Sender opens app",
      detail: "Next.js web app",
      kind: "start",
      icon: "play",
    },
    {
      id: "sign_in",
      label: "Sign in",
      detail: "Better Auth",
      kind: "step",
      icon: "key-round",
    },
    {
      id: "upload",
      label: "Upload image, doc or video",
      detail: "Next.js to Python API",
      kind: "step",
      icon: "upload",
    },
    {
      id: "encrypt",
      label: "Encrypt content",
      detail: "Python API, AES-256-GCM",
      kind: "step",
      icon: "lock",
    },
    {
      id: "store_ciphertext",
      label: "Store ciphertext in R2",
      detail: "metadata: expires_at = +24h",
      kind: "store",
      icon: "database",
    },
    {
      id: "generate_link",
      label: "Generate share link",
      detail: "Token + key in URL",
      kind: "step",
      icon: "link",
    },
    {
      id: "recipient_opens",
      label: "Recipient opens link",
      detail: "Shared URL",
      kind: "step",
      icon: "external-link",
    },
    {
      id: "expired_check",
      label: "Older than 24h?",
      kind: "decision",
      icon: "help-circle",
    },
    {
      id: "fetch_decrypt",
      label: "Fetch from R2 & decrypt",
      detail: "Python API",
      kind: "step",
      icon: "unlock",
    },
    {
      id: "view_download",
      label: "View / download",
      kind: "end",
      icon: "check",
    },
    {
      id: "link_expired",
      label: "Link expired (410)",
      kind: "failure",
      icon: "x-circle",
    },
    {
      id: "cleanup_job",
      label: "Hourly cleanup job",
      detail: "Delete R2 object, metadata & keys",
      kind: "failure",
      icon: "trash-2",
    },
  ],
  edges: [
    { from: "sender_opens", to: "sign_in", style: "solid" },
    { from: "sign_in", to: "upload", style: "solid" },
    { from: "upload", to: "encrypt", style: "solid" },
    { from: "encrypt", to: "store_ciphertext", style: "solid" },
    { from: "store_ciphertext", to: "generate_link", style: "solid" },
    { from: "generate_link", to: "recipient_opens", label: "shared", style: "solid" },
    { from: "recipient_opens", to: "expired_check", style: "solid" },
    { from: "expired_check", to: "fetch_decrypt", label: "No", style: "solid" },
    { from: "expired_check", to: "link_expired", label: "Yes", style: "solid" },
    { from: "fetch_decrypt", to: "view_download", style: "solid" },
    { from: "link_expired", to: "cleanup_job", label: "hourly", style: "dashed" },
  ],
  assumptions: [],
}
