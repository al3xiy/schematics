import Link from "next/link"
import { ChevronRight } from "lucide-react"

import { Icon } from "@/components/icon"
import { Badge } from "@/components/ui/badge"
import { SCALE_TIER_LABELS } from "@/lib/graph/schema"
import { TEMPLATES } from "@/lib/templates"

export function TemplateList() {
  return (
    <div className="border-t border-rule">
      {TEMPLATES.map((template) => (
        <Link
          key={template.slug}
          href={`/design/new?template=${template.slug}`}
          className="rule-row grid grid-cols-1 items-center gap-2 py-5 md:grid-cols-12 md:gap-6"
        >
          <span className="ui-small text-ink md:col-span-3">{template.title}</span>
          <span className="text-[13px] leading-5 text-graphite md:col-span-6">
            {template.description}
          </span>
          <span className="md:col-span-2 md:justify-self-start">
            <Badge variant="outline">{SCALE_TIER_LABELS[template.tier]}</Badge>
          </span>
          <span className="hidden justify-self-end md:col-span-1 md:block">
            <Icon icon={ChevronRight} className="text-graphite" />
          </span>
        </Link>
      ))}
    </div>
  )
}
