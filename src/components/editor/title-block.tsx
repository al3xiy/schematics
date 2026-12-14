import { SCALE_TIER_LABELS, type ScaleTier } from "@/lib/graph/schema"
import { formatDate } from "@/lib/utils"

interface TitleBlockProps {
  title: string
  tier: ScaleTier
  revision: number
  savedAt: string | Date
  author: string
}

export function TitleBlock({ title, tier, revision, savedAt, author }: TitleBlockProps) {
  return (
    <div
      className="pointer-events-none absolute right-4 bottom-4 z-20 grid h-24 w-80 grid-rows-[44px_26px_26px] border border-rule-strong bg-sheet"
      aria-label="Drawing title block"
    >
      <div className="flex min-w-0 items-center border-b border-rule px-3">
        <h3 className="truncate text-[15px] leading-5 font-normal text-ink" title={title}>
          {title}
        </h3>
      </div>
      <div className="grid grid-cols-2 border-b border-rule">
        <div className="flex items-center justify-between gap-2 border-r border-rule px-3">
          <span className="caption">Scale</span>
          <span className="text-[12px] leading-4 text-ink">{SCALE_TIER_LABELS[tier]}</span>
        </div>
        <div className="flex items-center justify-between gap-2 px-3">
          <span className="caption">Rev</span>
          <span className="text-[12px] leading-4 text-ink">{revision}</span>
        </div>
      </div>
      <div className="grid grid-cols-2">
        <div className="flex items-center justify-between gap-2 border-r border-rule px-3">
          <span className="caption">Saved</span>
          <span className="text-[12px] leading-4 text-ink">{formatDate(savedAt)}</span>
        </div>
        <div className="flex min-w-0 items-center justify-between gap-2 px-3">
          <span className="caption">Author</span>
          <span className="truncate text-[12px] leading-4 text-ink" title={author}>
            {author}
          </span>
        </div>
      </div>
    </div>
  )
}
