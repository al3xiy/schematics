import { createOpenAI } from "@ai-sdk/openai"

/**
 * OpenAI-compatible provider so the endpoint can point at Groq, LiteLLM,
 * OpenRouter or a local vLLM server without a code change.
 */
export function getModel() {
  const provider = createOpenAI({
    baseURL: process.env.LLM_BASE_URL,
    apiKey: process.env.LLM_API_KEY,
  })

  const model = process.env.LLM_MODEL
  if (!model) {
    throw new Error("LLM_MODEL is not set.")
  }

  // Use the chat-completions API so OpenAI-compatible servers (Groq, LiteLLM,
  // vLLM) work. The default OpenAI provider model targets /responses.
  return provider.chat(model)
}

export const AI_TIMEOUT_MS = 60_000
