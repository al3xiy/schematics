"use client"

import { useState } from "react"
import { Copy } from "lucide-react"
import { toast } from "sonner"

import { Icon } from "@/components/icon"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Switch } from "@/components/ui/switch"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"

interface SharePopoverProps {
  designId?: string
  isPublic: boolean
  disabled?: boolean
  onToggle: (next: boolean) => Promise<boolean>
}

export function SharePopover({
  designId,
  isPublic,
  disabled,
  onToggle,
}: SharePopoverProps) {
  const [pending, setPending] = useState(false)

  const publicUrl =
    designId && typeof window !== "undefined"
      ? `${process.env.NEXT_PUBLIC_APP_URL || window.location.origin}/d/${designId}`
      : ""

  const copy = async () => {
    if (!publicUrl) return
    try {
      await navigator.clipboard.writeText(publicUrl)
      toast.success("Link copied")
    } catch {
      toast.error("Couldn't copy the link. Select it and copy manually.")
    }
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" disabled={disabled}>
          Share
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80">
        <div className="flex flex-col gap-1">
          <h2 className="ui-small text-ink">Share</h2>
          <p className="caption">
            A public link opens a read-only viewer. No account is needed to read it.
          </p>
        </div>

        {!designId ? (
          <p className="caption">Save the design before sharing it.</p>
        ) : (
          <>
            <div className="flex items-center justify-between gap-4 border-t border-rule pt-4">
              <div className="flex flex-col gap-0.5">
                <Label htmlFor="public-switch" className="ui-small text-ink">
                  Public link
                </Label>
                <span className="caption">
                  {isPublic ? "Anyone with the link can view." : "Only you can open it."}
                </span>
              </div>
              <Switch
                id="public-switch"
                checked={isPublic}
                disabled={pending}
                onCheckedChange={async (next) => {
                  setPending(true)
                  const ok = await onToggle(next)
                  setPending(false)
                  if (ok) {
                    toast.success(next ? "Design shared" : "Sharing turned off")
                  }
                }}
              />
            </div>

            {isPublic ? (
              <div className="flex flex-col gap-2">
                <Label htmlFor="public-url" className="caption">
                  Public URL
                </Label>
                <div className="flex gap-2">
                  <Input
                    id="public-url"
                    readOnly
                    value={publicUrl}
                    className="text-[12px]"
                    onFocus={(event) => event.currentTarget.select()}
                  />
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        onClick={copy}
                        aria-label="Copy public link"
                      >
                        <Icon icon={Copy} />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Copy link</TooltipContent>
                  </Tooltip>
                </div>
              </div>
            ) : null}
          </>
        )}
      </PopoverContent>
    </Popover>
  )
}
