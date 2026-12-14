"use client"

import Link from "next/link"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

interface SignInDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  reason: "save" | "ai"
}

export function SignInDialog({ open, onOpenChange, reason }: SignInDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="h2 font-light">Sign in to continue</DialogTitle>
          <DialogDescription className="caption">
            {reason === "save"
              ? "An account lets you save this design, keep revisions and share a read-only link. Guest drafts stay in this browser."
              : "AI generation and explanations need an account so requests can be counted against your daily limit."}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button asChild>
            <Link href="/sign-in">Sign in</Link>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
