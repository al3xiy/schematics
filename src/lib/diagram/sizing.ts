/**
 * Deterministic node size shared by ELK layout and the React Flow node
 * renderer so labels never overflow and edges meet node boundaries.
 */
export function sizeForDiagramNode(
  kind: string,
  label: string,
  detail?: string,
): { width: number; height: number } {
  const longest = Math.max(label.length, (detail ?? "").length)
  const w = Math.min(240, Math.max(140, longest * 7.5 + 56))
  const h = kind === "decision" ? 96 : detail ? 64 : 48
  return {
    width: kind === "decision" ? Math.max(w, 170) : w,
    height: h,
  }
}
