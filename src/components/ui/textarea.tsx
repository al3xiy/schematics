import * as React from "react"
import { cn } from "cn"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex field-sizing-content min-h-20 w-full resize-none rounded-[2px] border border-rule-strong bg-sheet px-3 py-2 text-[13px] leading-5 text-ink transition-colors outline-none placeholder:text-graphite focus-visible:border-draft disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-alert",
        className,
      )}
      {...props}
    />
  )
}

export { Textarea }
