import * as React from "react"
import { cn } from "cn"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "h-8 w-full min-w-0 rounded-[2px] border border-rule-strong bg-sheet px-3 py-1 text-[13px] leading-5 text-ink transition-colors outline-none file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-[12px] file:text-ink placeholder:text-graphite focus-visible:border-draft disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-alert",
        className,
      )}
      {...props}
    />
  )
}

export { Input }
