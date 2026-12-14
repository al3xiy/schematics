import type { Graph, ScaleTier } from "@/lib/graph/schema"

import { R001 } from "./R001"
import { R002 } from "./R002"
import { R003 } from "./R003"
import { R004 } from "./R004"
import { R005 } from "./R005"
import { R006 } from "./R006"
import { R007 } from "./R007"
import { R008 } from "./R008"
import { R009 } from "./R009"
import { R010 } from "./R010"
import { R011 } from "./R011"
import { R012 } from "./R012"
import { R013 } from "./R013"
import {
  SEVERITY_ORDER,
  type Finding,
  type Rule,
  type RuleContext,
  type Severity,
} from "./types"

const RULES: Rule[] = [
  R001,
  R002,
  R003,
  R004,
  R005,
  R006,
  R007,
  R008,
  R009,
  R010,
  R011,
  R012,
  R013,
]

export function runRules(graph: Graph, tier: ScaleTier): Finding[] {
  const ctx: RuleContext = { tier }
  const findings = RULES.flatMap((rule) => rule(graph, ctx))
  return findings.sort((a, b) => {
    const bySeverity = SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]
    if (bySeverity !== 0) return bySeverity
    return a.id.localeCompare(b.id)
  })
}

export function groupFindings(findings: Finding[]): Record<Severity, Finding[]> {
  return {
    critical: findings.filter((finding) => finding.severity === "critical"),
    warning: findings.filter((finding) => finding.severity === "warning"),
    info: findings.filter((finding) => finding.severity === "info"),
  }
}

export type { Finding, Severity }
