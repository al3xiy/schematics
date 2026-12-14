import {
  Document,
  Page,
  Text,
  View,
} from "@react-pdf/renderer"

import type { Graph, ScaleTier } from "@/lib/graph/schema"
import { SCALE_TIER_LABELS } from "@/lib/graph/schema"
import type { Finding, Severity } from "@/lib/rules/types"
import { formatDate } from "@/lib/utils"
import { PdfDiagram } from "./diagram"
import { registerPdfFonts } from "./fonts"
import { colors, styles } from "./styles"

export interface SchematicsPdfProps {
  title: string
  description: string | null
  tier: ScaleTier
  revision: number
  updatedAt: Date | string
  author: string
  graph: Graph
  findings: Finding[]
  analysis: string | null
}

const SEVERITY_LABEL: Record<Severity, string> = {
  critical: "Critical",
  warning: "Warning",
  info: "Info",
}

const SEVERITY_COLOR: Record<Severity, string> = {
  critical: colors.alert,
  warning: colors.caution,
  info: colors.graphite,
}

function SheetFrame() {
  return <View style={styles.frame} fixed />
}

function pageLayout({
  children,
  pageNumber,
  totalPages,
}: {
  children: React.ReactNode
  pageNumber?: number
  totalPages?: number
}) {
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }}>{children}</View>
      <View style={styles.pageFooter}>
        <Text>Schematics · architecture sheet</Text>
        <Text>
          {pageNumber ?? ""} / {totalPages ?? ""}
        </Text>
      </View>
    </View>
  )
}

function PageHeader({ title }: { title: string }) {
  return (
    <View style={styles.pageHeader}>
      <Text>Schematics</Text>
      <Text>{title}</Text>
    </View>
  )
}

function keyProps(node: Graph["nodes"][number]) {
  const props = node.props
  const values: string[] = []
  if (props.stateful) values.push("stateful")
  if (props.authRequired) values.push("auth required")
  if (props.rateLimited) values.push("rate limited")
  if (props.backupEnabled) values.push("backups")
  if (props.autoscaling) values.push("autoscaling")
  if (props.maxQueueLength) values.push(`max ${props.maxQueueLength}`)
  if (props.hasDeadLetterQueue) values.push("dead-letter queue")
  if (props.gpu) values.push(props.gpu)
  if (props.region) values.push(props.region)
  return values.join(", ") || "—"
}

function stripMarkdown(markdown: string) {
  return markdown
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/^\s*[-*]\s+/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
}

export function SchematicsPdf({
  title,
  description,
  tier,
  revision,
  updatedAt,
  author,
  graph,
  findings,
  analysis,
}: SchematicsPdfProps) {
  registerPdfFonts()

  const nodeById = new Map(graph.nodes.map((node) => [node.id, node]))
  const groups: Severity[] = ["critical", "warning", "info"]
  const analysisParagraphs = analysis ? stripMarkdown(analysis) : []

  return (
    <Document
      title={`${title} · Schematics`}
      author={author}
      subject="Software architecture review"
      creator="Schematics"
    >
      <Page size="A4" orientation="landscape" style={styles.page} layout={pageLayout}>
        <SheetFrame />
        <View style={styles.cover}>
          <Text style={{ fontSize: 8, color: colors.graphite }}>Schematics</Text>
          <Text style={[styles.coverTitle, { marginTop: 24 }]}>{title}</Text>
          {description ? (
            <Text style={styles.coverDescription}>{description}</Text>
          ) : (
            <Text style={styles.coverDescription}>
              A typed architecture drawing with a deterministic review.
            </Text>
          )}

          <View style={styles.coverMeta}>
            <View>
              <Text style={styles.coverMetaLabel}>Scale tier</Text>
              <Text style={styles.coverMetaValue}>
                {SCALE_TIER_LABELS[tier]}
              </Text>
            </View>
            <View>
              <Text style={styles.coverMetaLabel}>Revision</Text>
              <Text style={styles.coverMetaValue}>{revision}</Text>
            </View>
            <View>
              <Text style={styles.coverMetaLabel}>Date</Text>
              <Text style={styles.coverMetaValue}>{formatDate(updatedAt)}</Text>
            </View>
            <View>
              <Text style={styles.coverMetaLabel}>Author</Text>
              <Text style={styles.coverMetaValue}>{author}</Text>
            </View>
          </View>
        </View>
        <Text style={styles.coverMark}>Made with Schematics</Text>
      </Page>

      <Page
        size="A4"
        orientation="landscape"
        style={{ backgroundColor: colors.sheet, fontFamily: "Jost" }}
        layout={pageLayout}
      >
        <PdfDiagram
          graph={graph}
          title={title}
          tier={tier}
          revision={revision}
          savedAt={updatedAt}
          author={author}
        />
      </Page>

      <Page size="A4" orientation="landscape" style={styles.page} wrap layout={pageLayout}>
        <SheetFrame />
        <PageHeader title={title} />
        <Text style={styles.sectionTitle}>Components</Text>
        <Text style={styles.sectionLede}>
          Every component is a typed node. Technology names are free text; the kind
          decides which rules apply.
        </Text>
        <View style={styles.table}>
          <View style={styles.tableHeader} fixed>
            <Text style={styles.cellLabel}>Label</Text>
            <Text style={styles.cellKind}>Kind</Text>
            <Text style={styles.cellTech}>Technology</Text>
            <Text style={styles.cellReplicas}>Replicas</Text>
            <Text style={styles.cellProps}>Key props</Text>
          </View>
          {graph.nodes.map((node) => (
            <View key={node.id} style={styles.tableRow} wrap={false}>
              <Text style={styles.cellLabel}>{node.label}</Text>
              <Text style={styles.cellKind}>{node.kind}</Text>
              <Text style={styles.cellTech}>{node.props.technology ?? "—"}</Text>
              <Text style={styles.cellReplicas}>{node.props.replicas}</Text>
              <Text style={styles.cellProps}>{keyProps(node)}</Text>
            </View>
          ))}
          {graph.nodes.length === 0 ? (
            <Text style={styles.empty}>No components in this design.</Text>
          ) : null}
        </View>
      </Page>

      <Page size="A4" orientation="landscape" style={styles.page} wrap layout={pageLayout}>
        <SheetFrame />
        <PageHeader title={title} />
        <Text style={styles.sectionTitle}>Connections</Text>
        <Text style={styles.sectionLede}>
          An edge records its protocol and whether the caller waits. Dashed edges are
          asynchronous.
        </Text>
        <View style={styles.table}>
          <View style={styles.tableHeader} fixed>
            <Text style={styles.cellSource}>Source</Text>
            <Text style={styles.cellTarget}>Target</Text>
            <Text style={styles.cellProtocol}>Protocol</Text>
            <Text style={styles.cellSync}>Mode</Text>
          </View>
          {graph.edges.map((edge) => (
            <View key={edge.id} style={styles.tableRow} wrap={false}>
              <Text style={styles.cellSource}>
                {nodeById.get(edge.source)?.label ?? edge.source}
              </Text>
              <Text style={styles.cellTarget}>
                {nodeById.get(edge.target)?.label ?? edge.target}
              </Text>
              <Text style={styles.cellProtocol}>{edge.protocol}</Text>
              <Text style={styles.cellSync}>
                {edge.async ? "Async" : "Sync"}
                {edge.label ? ` · ${edge.label}` : ""}
              </Text>
            </View>
          ))}
          {graph.edges.length === 0 ? (
            <Text style={styles.empty}>No connections in this design.</Text>
          ) : null}
        </View>
      </Page>

      <Page size="A4" orientation="landscape" style={styles.page} wrap layout={pageLayout}>
        <SheetFrame />
        <PageHeader title={title} />
        <Text style={styles.sectionTitle}>Review</Text>
        <Text style={styles.sectionLede}>
          Deterministic checks for the {SCALE_TIER_LABELS[tier].toLowerCase()} tier. The
          rules are the same ones shown in the editor.
        </Text>

        {findings.length === 0 ? (
          <Text style={styles.empty}>
            No problems found for the {tier === "prototype" ? "prototype" : tier} tier.
          </Text>
        ) : (
          groups.map((severity) => {
            const list = findings.filter((finding) => finding.severity === severity)
            if (list.length === 0) return null
            return (
              <View key={severity} style={{ marginBottom: 10 }}>
                <Text
                  style={{
                    fontSize: 8,
                    color: SEVERITY_COLOR[severity],
                    marginBottom: 3,
                    marginTop: 6,
                  }}
                >
                  {SEVERITY_LABEL[severity]} · {list.length}
                </Text>
                {list.map((finding) => (
                  <View key={finding.id} style={styles.finding} wrap={false}>
                    <View style={styles.findingHead}>
                      <Text
                        style={[
                          styles.findingSeverity,
                          { color: SEVERITY_COLOR[severity] },
                        ]}
                      >
                        {SEVERITY_LABEL[severity]}
                      </Text>
                      <Text style={styles.findingTitle}>{finding.title}</Text>
                    </View>
                    <Text style={styles.findingBody}>{finding.why}</Text>
                    <Text style={styles.findingFix}>{finding.fix}</Text>
                  </View>
                ))}
              </View>
            )
          })
        )}

        {analysisParagraphs.length > 0 ? (
          <View style={styles.analysis}>
            <Text style={styles.analysisTitle}>Analysis</Text>
            {analysisParagraphs.map((paragraph, index) => (
              <Text
                key={index}
                style={[styles.analysisText, { marginBottom: 5 }]}
              >
                {paragraph}
              </Text>
            ))}
          </View>
        ) : null}

      </Page>
    </Document>
  )
}
