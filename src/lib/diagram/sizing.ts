export interface NodeSize {
  width: number
  height: number
}

function snapFlowWidth(labelLength: number, detailLength: number) {
  const raw = Math.min(220, Math.max(140, Math.max(labelLength, detailLength) * 7.5 + 56))
  if (raw <= 155) return 140
  if (raw <= 195) return 180
  return 220
}

/**
 * Flowchart node size. Widths snap to 140 / 180 / 220 so rows look uniform.
 * Shared by layout and the React Flow renderer so labels never overflow and
 * edges meet node boundaries.
 */
export function sizeForDiagramNode(
  kind: string,
  label: string,
  detail?: string,
): NodeSize {
  const width = snapFlowWidth(label.length, (detail ?? "").length)
  const height = kind === "decision" ? 96 : detail ? 64 : 48
  return {
    width: kind === "decision" ? Math.max(width, 180) : width,
    height,
  }
}

/** Architecture component card: 200 wide, 64 high (72 when detail wraps). */
export function sizeForArchitectureNode(label: string, detail?: string): NodeSize {
  const wraps = Boolean(detail && detail.trim().length > 25) || label.trim().length > 22
  return { width: 200, height: wraps ? 72 : 64 }
}

export function sizeForArchitectureActor(label: string, detail?: string): NodeSize {
  return { width: 100, height: detail ? 68 : 56 }
}

export function sizeForGraphNode(
  node: { kind: string; label: string; detail?: string },
  diagramType?: string,
): NodeSize {
  if (diagramType === "architecture") {
    return node.kind === "actor"
      ? sizeForArchitectureActor(node.label, node.detail)
      : sizeForArchitectureNode(node.label, node.detail)
  }
  return sizeForDiagramNode(node.kind, node.label, node.detail)
}
