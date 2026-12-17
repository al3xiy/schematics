import type { Metadata } from "next"

import { TemplateList } from "@/components/marketing/template-list"

export const metadata: Metadata = {
  title: "Templates",
  description:
    "Starter architectures for a web app, RAG chatbot, agent with tools, vLLM on Kubernetes and a daily research agent.",
}

export default function TemplatesPage() {
  return (
    <main className="page-grid py-16">
      <div className="mb-10 flex max-w-[60ch] flex-col gap-4">
        <h1>Template architectures</h1>
        <p className="text-graphite">
          Open a starter design, then change it. Each template is a real graph with
          typed components, so review and export work straight away.
        </p>
      </div>
      <div className="border-b border-rule">
        <TemplateList />
      </div>
    </main>
  )
}
