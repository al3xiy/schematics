"use client"

import { DynamicIcon, iconNames, type IconName } from "lucide-react/dynamic"
import {
  siCloudflare,
  siDocker,
  siFastapi,
  siGithub,
  siKubernetes,
  siNextdotjs,
  siPostgresql,
  siPython,
  siRedis,
  siVercel,
} from "simple-icons"

import {
  ALLOWED_LUCIDE_ICONS,
  KNOWN_BRAND_SLUGS,
} from "@/lib/diagram/schema"

const LUCIDE_NAMES = new Set<string>(iconNames)
const ALLOWED_LUCIDE = new Set<string>(ALLOWED_LUCIDE_ICONS)

const BRAND_ICONS: Record<string, { path: string; hex: string }> = {
  nextdotjs: siNextdotjs,
  python: siPython,
  fastapi: siFastapi,
  cloudflare: siCloudflare,
  postgresql: siPostgresql,
  vercel: siVercel,
  redis: siRedis,
  docker: siDocker,
  kubernetes: siKubernetes,
  github: siGithub,
}

const FALLBACK_BY_KIND: Record<string, string> = {
  start: "play",
  end: "check-circle",
  decision: "help-circle",
  failure: "x-circle",
  store: "database",
  external: "cloud",
  actor: "user",
  step: "workflow",
}

const FALLBACK_BY_TIER: Record<string, string> = {
  client: "monitor",
  frontend: "monitor",
  backend: "server",
  data: "database",
  external: "cloud",
}

export type ResolvedDiagramIcon =
  | { type: "brand"; path: string; hex: string }
  | { type: "lucide"; name: IconName }

function validLucide(name: string): IconName | null {
  if (ALLOWED_LUCIDE.has(name) && LUCIDE_NAMES.has(name)) return name as IconName
  return null
}

export function resolveDiagramIcon(options: {
  kind: string
  icon?: string
  label?: string
  tier?: string
}): ResolvedDiagramIcon {
  const { kind, icon, label, tier } = options
  const lowerLabel = (label ?? "").toLowerCase()

  // Prefer explicit deletion/scheduled icons for those steps when no icon is given.
  if (!icon) {
    if (/\b(delete|deletes|deletion|purge|purges|remove|destroy)\b/.test(lowerLabel)) {
      const deletion = validLucide("trash-2")
      if (deletion) return { type: "lucide", name: deletion }
    }
    if (/\b(cleanup|hourly|schedule|scheduled|cron|timer)\b/.test(lowerLabel)) {
      const scheduled = validLucide("clock")
      if (scheduled) return { type: "lucide", name: scheduled }
    }
  }

  if (icon) {
    const [namespace, ...rest] = icon.split(":")
    const value = rest.join(":")
    if (namespace === "lucide") {
      const name = validLucide(value)
      if (name) return { type: "lucide", name }
    }
    if (namespace === "brand" && (KNOWN_BRAND_SLUGS as readonly string[]).includes(value)) {
      const brand = BRAND_ICONS[value]
      if (brand) return { type: "brand", path: brand.path, hex: brand.hex }
    }
  }

  const tierFallback = tier ? FALLBACK_BY_TIER[tier] : undefined
  const fallbackName =
    (tierFallback ? validLucide(tierFallback) : null) ??
    validLucide(FALLBACK_BY_KIND[kind] ?? "workflow") ??
    ("workflow" as IconName)
  return { type: "lucide", name: fallbackName }
}

export function DiagramIcon({
  kind,
  icon,
  label,
  tier,
  size = 18,
  className,
}: {
  kind: string
  icon?: string
  label?: string
  tier?: string
  size?: number
  className?: string
}) {
  const resolved = resolveDiagramIcon({ kind, icon, label, tier })
  if (resolved.type === "brand") {
    return (
      <svg
        viewBox="0 0 24 24"
        width={size}
        height={size}
        fill="currentColor"
        aria-hidden="true"
        className={className}
      >
        <path d={resolved.path} />
      </svg>
    )
  }
  return (
    <DynamicIcon
      name={resolved.name}
      size={size}
      strokeWidth={1.25}
      aria-hidden="true"
      className={className}
    />
  )
}
