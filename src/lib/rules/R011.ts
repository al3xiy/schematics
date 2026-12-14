import { makeFinding, type Rule } from "./types"

const BACKUP_KINDS = new Set(["database", "vector-db", "object-storage"])

export const R011: Rule = (graph, { tier }) => {
  const severity = tier === "1m" || tier === "100m" ? "warning" : "info"

  return graph.nodes
    .filter((node) => BACKUP_KINDS.has(node.kind) && node.props.backupEnabled !== true)
    .map((node) =>
      makeFinding({
        ruleId: "R011",
        nodeIds: [node.id],
        severity,
        title: "No backups on datastore",
        why: `${node.label} has no backups enabled, so corruption or accidental deletion would be unrecoverable.`,
        fix: "Enable automated backups and test a restore before relying on them.",
      }),
    )
}
