"use client"

import * as React from "react"
import { cn } from "cn"
import { Switch as SwitchPrimitive } from "radix-ui"

function Switch({
  className,
  ...props
}: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "peer relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-[2px] border border-rule-strong bg-sheet p-0.5 transition-colors outline-none after:absolute after:-inset-x-1 after:-inset-y-2 focus-visible:border-draft disabled:cursor-not-allowed disabled:opacity-50 data-checked:border-draft data-checked:bg-draft data-unchecked:bg-sheet",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className="pointer-events-none block size-3.5 rounded-[1px] bg-rule-strong transition-transform data-checked:translate-x-4 data-checked:bg-white data-unchecked:translate-x-0"
      />
    </SwitchPrimitive.Root>
  )
}

export { Switch }
