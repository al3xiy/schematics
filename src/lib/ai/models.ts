export interface FreeModelLimit {
  id: string
  label: string
  provider: string
  rpm: number
  rpd: number
  tpm: string
  tpd: string
}

/**
 * Reference free-tier limits for the configured Groq models (from Groq's
 * rate-limit documentation, checked 2026-12-17). These are informational only:
 * Schematics does not enforce an app-side request limit.
 */
export const FREE_MODEL_CATALOG: FreeModelLimit[] = [
  {
    id: "openai/gpt-oss-120b",
    label: "GPT-OSS 120B",
    provider: "Groq",
    rpm: 10,
    rpd: 100,
    tpm: "8K",
    tpd: "200K",
  },
  {
    id: "openai/gpt-oss-20b",
    label: "GPT-OSS 20B",
    provider: "Groq",
    rpm: 10,
    rpd: 100,
    tpm: "8K",
    tpd: "200K",
  },
  {
    id: "openai/gpt-oss-safeguard-20b",
    label: "GPT-OSS Safeguard 20B",
    provider: "Groq",
    rpm: 3,
    rpd: 100,
    tpm: "2K",
    tpd: "200K",
  },
  {
    id: "qwen/qwen3.8-27b",
    label: "Qwen 3.8 27B",
    provider: "Groq",
    rpm: 10,
    rpd: 100,
    tpm: "8K",
    tpd: "200K",
  },
]

export function configuredModelId() {
  return process.env.LLM_MODEL ?? ""
}

export function configuredProviderHost() {
  const raw = process.env.LLM_BASE_URL
  if (!raw) return "Not configured"
  try {
    return new URL(raw).host
  } catch {
    return raw
  }
}
