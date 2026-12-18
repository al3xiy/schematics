import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"

import { SiteHeader } from "@/components/site-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  FREE_MODEL_CATALOG,
  configuredModelId,
  configuredProviderHost,
} from "@/lib/ai/models"
import { readAiQuota, readAiUsageHistory } from "@/lib/ai/quota"
import { getSessionUser } from "@/lib/auth/server"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Settings & usage",
}

export default async function SettingsPage() {
  const user = await getSessionUser()
  if (!user) redirect("/sign-in")

  const [today, history] = await Promise.all([
    readAiQuota(user.id),
    readAiUsageHistory(user.id, 30),
  ])
  const modelId = configuredModelId()
  const currentModel = FREE_MODEL_CATALOG.find((model) => model.id === modelId)
  const totalRecent = history.reduce((sum, row) => sum + row.count, 0)
  const isSuperuser = user.role === "superuser"

  return (
    <div className="flex min-h-svh flex-col bg-sheet">
      <SiteHeader />

      <main className="page-grid flex-1 py-12">
        <div className="flex flex-col justify-between gap-6 border-b border-rule pb-8 md:flex-row md:items-end">
          <div className="flex flex-col gap-2">
            <h1>Settings & usage</h1>
            <p className="max-w-[58ch] text-graphite">
              Your account, the configured AI model and its free-tier limits, and your
              AI usage. AI requests are not capped by Schematics — provider limits apply
              at the model provider.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/dashboard">Dashboard</Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/design/new">New diagram</Link>
            </Button>
          </div>
        </div>

        <section className="grid grid-cols-1 gap-8 py-8 lg:grid-cols-2">
          <div className="flex flex-col gap-4">
            <h2 className="h3">Account</h2>
            <dl className="divide-y divide-rule border-y border-rule text-[13px]">
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="text-graphite">Name</dt>
                <dd className="text-ink">{user.name}</dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="text-graphite">Email</dt>
                <dd className="text-ink">{user.email}</dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="text-graphite">Role</dt>
                <dd>
                  <Badge variant={isSuperuser ? "default" : "outline"}>
                    {isSuperuser ? "Superuser" : user.role || "User"}
                  </Badge>
                </dd>
              </div>
            </dl>
          </div>

          <div className="flex flex-col gap-4">
            <h2 className="h3">Current model</h2>
            <dl className="divide-y divide-rule border-y border-rule text-[13px]">
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="text-graphite">Model</dt>
                <dd className="text-ink">{modelId || "Not configured"}</dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="text-graphite">Provider endpoint</dt>
                <dd className="text-ink">{configuredProviderHost()}</dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="text-graphite">Free-tier limits</dt>
                <dd className="text-ink">
                  {currentModel
                    ? `${currentModel.rpm} RPM · ${currentModel.rpd} RPD · ${currentModel.tpm} TPM · ${currentModel.tpd} TPD`
                    : "Depends on your provider"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="text-graphite">App-side request limit</dt>
                <dd className="text-ink">None</dd>
              </div>
            </dl>
          </div>
        </section>

        <section className="border-t border-rule py-8">
          <div className="mb-4 flex flex-col gap-1">
            <h2 className="h3">Models and free-tier limits</h2>
            <p className="max-w-[70ch] text-[13px] leading-5 text-graphite">
              Reference free-plan limits for Groq models, from the provider&apos;s
              rate-limit documentation. These limits are enforced by Groq, not by
              Schematics. RPM = requests per minute, RPD = requests per day, TPM =
              tokens per minute, TPD = tokens per day.
            </p>
          </div>
          <Table>
            <TableHeader>
              <TableRow className="border-rule hover:bg-transparent">
                <TableHead className="h-10 pl-0 text-[12px] font-normal text-graphite">
                  Model
                </TableHead>
                <TableHead className="h-10 text-[12px] font-normal text-graphite">
                  Provider
                </TableHead>
                <TableHead className="h-10 text-[12px] font-normal text-graphite">
                  RPM
                </TableHead>
                <TableHead className="h-10 text-[12px] font-normal text-graphite">
                  RPD
                </TableHead>
                <TableHead className="h-10 text-[12px] font-normal text-graphite">
                  TPM
                </TableHead>
                <TableHead className="h-10 pr-0 text-[12px] font-normal text-graphite">
                  TPD
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {FREE_MODEL_CATALOG.map((model) => {
                const active = model.id === modelId
                return (
                  <TableRow
                    key={model.id}
                    className={`border-rule hover:bg-transparent ${
                      active ? "bg-elevated/60" : ""
                    }`}
                  >
                    <TableCell className="py-3 pl-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[12px] text-ink">{model.id}</span>
                        {active ? <Badge>Current</Badge> : null}
                      </div>
                    </TableCell>
                    <TableCell className="py-3 text-[13px] text-graphite">
                      {model.provider}
                    </TableCell>
                    <TableCell className="py-3 text-[13px] text-ink">{model.rpm}</TableCell>
                    <TableCell className="py-3 text-[13px] text-ink">{model.rpd}</TableCell>
                    <TableCell className="py-3 text-[13px] text-ink">{model.tpm}</TableCell>
                    <TableCell className="py-3 pr-0 text-[13px] text-ink">
                      {model.tpd}
                    </TableCell>
                  </TableRow>
                )
              })}
              {modelId && !currentModel ? (
                <TableRow className="border-rule hover:bg-transparent">
                  <TableCell className="py-3 pl-0 font-mono text-[12px] text-ink">
                    {modelId}
                  </TableCell>
                  <TableCell className="py-3 text-[13px] text-graphite" colSpan={5}>
                    Custom / self-hosted model — limits depend on your provider.
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        </section>

        <section className="border-t border-rule py-8">
          <div className="mb-4 flex flex-col gap-1">
            <h2 className="h3">AI usage</h2>
            <p className="text-[13px] leading-5 text-graphite">
              Requests recorded by Schematics for your account. No requests are blocked
              or limited by the app.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-rule bg-panel p-4">
              <p className="text-[11px] text-graphite">Today</p>
              <p className="mt-1 text-[28px] leading-8 font-normal text-ink">
                {today.count}
              </p>
              <p className="text-[11px] text-graphite">AI requests</p>
            </div>
            <div className="rounded-xl border border-rule bg-panel p-4">
              <p className="text-[11px] text-graphite">Last 30 recorded days</p>
              <p className="mt-1 text-[28px] leading-8 font-normal text-ink">
                {totalRecent}
              </p>
              <p className="text-[11px] text-graphite">AI requests</p>
            </div>
            <div className="rounded-xl border border-rule bg-panel p-4">
              <p className="text-[11px] text-graphite">App-side limit</p>
              <p className="mt-1 text-[28px] leading-8 font-normal text-ink">None</p>
              <p className="text-[11px] text-graphite">Provider limits apply</p>
            </div>
          </div>

          {history.length > 0 ? (
            <div className="mt-6">
              <Table>
                <TableHeader>
                  <TableRow className="border-rule hover:bg-transparent">
                    <TableHead className="h-10 pl-0 text-[12px] font-normal text-graphite">
                      Day (UTC)
                    </TableHead>
                    <TableHead className="h-10 pr-0 text-right text-[12px] font-normal text-graphite">
                      AI requests
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {history.map((row) => (
                    <TableRow key={row.day} className="border-rule hover:bg-transparent">
                      <TableCell className="py-2.5 pl-0 text-[13px] text-ink">
                        {row.day}
                      </TableCell>
                      <TableCell className="py-2.5 pr-0 text-right text-[13px] text-ink">
                        {row.count}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <p className="mt-6 text-[13px] text-graphite">
              No AI requests recorded yet. Start a diagram in AI chat and usage will
              appear here.
            </p>
          )}
        </section>
      </main>
    </div>
  )
}
