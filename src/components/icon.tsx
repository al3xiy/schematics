import type { LucideIcon, LucideProps } from "lucide-react"

interface IconProps extends Omit<LucideProps, "ref"> {
  icon: LucideIcon
  size?: number
}

/**
 * One wrapper for every Lucide icon so stroke width cannot drift.
 * Node icons pass size={18}; chrome uses the 16px default.
 */
export function Icon({ icon: LucideGlyph, size = 16, strokeWidth = 1.25, ...props }: IconProps) {
  return (
    <LucideGlyph
      size={size}
      strokeWidth={strokeWidth}
      aria-hidden="true"
      focusable="false"
      {...props}
    />
  )
}
