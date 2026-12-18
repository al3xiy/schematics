import type { StyleDefaults, StylePalette, StyleTypography } from "@/db/schema"

export interface CustomStyleData {
  id: string
  name: string
  palette: StylePalette
  typography: StyleTypography
  defaults: StyleDefaults
  sourceName?: string | null
  updatedAt?: string
}

export const DEFAULT_STYLE_PALETTE: StylePalette = {
  background: "#131417",
  surface: "#1b1d21",
  ink: "#f2f3f5",
  accent: "#4b8df8",
  node: "#4b8df8",
  edge: "#8b93a1",
}

export const DEFAULT_STYLE_TYPOGRAPHY: StyleTypography = {
  fontFamily: "Jost",
  fontWeight: 400,
}

export const DEFAULT_STYLE_DEFAULTS: StyleDefaults = {
  nodeRadius: 10,
  strokeWidth: 1.5,
  styleMode: "plain",
}

export const ACTIVE_STYLE_KEY = "schematics:style"

export function defaultStyleName(userName: string) {
  const firstName = (userName || "My").trim().split(/\s+/)[0] || "My"
  return `${firstName}' Style`
}
