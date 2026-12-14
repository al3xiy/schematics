"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import { Copy, Link as LinkIcon, Trash2 } from "lucide-react"
import { toast } from "sonner"

import { deleteDesign, duplicateDesign } from "@/app/actions/designs"
import { Icon } from "@/components/icon"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { formatDateTime } from "@/lib/utils"

export interface DesignRowData {
  id: string
  title: string
  scaleTier: string
  scaleTierLabel: string
  isPublic: boolean
  revision: number
  updatedAt: string
  nodeCount: number
}

interface DesignsTableProps {
  designs: DesignRowData[]
}

export function DesignsTable({ designs }: DesignsTableProps) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [deleteTarget, setDeleteTarget] = useState<DesignRowData | null>(null)

  const duplicate = (design: DesignRowData) => {
    startTransition(async () => {
      const result = await duplicateDesign({ designId: design.id })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      toast.success("Duplicated")
      router.push(`/design/${result.data.id}`)
    })
  }

  const remove = () => {
    if (!deleteTarget) return
    const target = deleteTarget
    startTransition(async () => {
      const result = await deleteDesign({ designId: target.id })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      setDeleteTarget(null)
      toast.success("Deleted")
      router.refresh()
    })
  }

  return (
    <>
      <Table>
        <TableHeader>
          <TableRow className="border-rule hover:bg-transparent">
            <TableHead className="h-10 pl-0 text-[12px] font-normal text-graphite">
              Design
            </TableHead>
            <TableHead className="h-10 text-[12px] font-normal text-graphite">
              Scale
            </TableHead>
            <TableHead className="h-10 text-[12px] font-normal text-graphite">
              Revision
            </TableHead>
            <TableHead className="h-10 text-[12px] font-normal text-graphite">
              Sharing
            </TableHead>
            <TableHead className="h-10 text-[12px] font-normal text-graphite">
              Updated
            </TableHead>
            <TableHead className="h-10 pr-0 text-right text-[12px] font-normal text-graphite">
              Actions
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {designs.map((design) => (
            <TableRow key={design.id} className="border-rule hover:bg-transparent">
              <TableCell className="py-4 pl-0">
                <Link
                  href={`/design/${design.id}`}
                  className="flex flex-col gap-0.5 text-ink no-underline"
                >
                  <span className="text-[14px] leading-5 font-normal">
                    {design.title}
                  </span>
                  <span className="caption">
                    {design.nodeCount} {design.nodeCount === 1 ? "component" : "components"}
                  </span>
                </Link>
              </TableCell>
              <TableCell className="py-4">
                <Badge variant="outline">{design.scaleTierLabel}</Badge>
              </TableCell>
              <TableCell className="py-4 text-[13px] text-graphite">
                Rev {design.revision}
              </TableCell>
              <TableCell className="py-4">
                <Badge variant={design.isPublic ? "secondary" : "outline"}>
                  {design.isPublic ? "Public" : "Private"}
                </Badge>
              </TableCell>
              <TableCell className="py-4 text-[13px] text-graphite">
                {formatDateTime(design.updatedAt)}
              </TableCell>
              <TableCell className="py-4 pr-0 text-right">
                <div className="flex items-center justify-end gap-1">
                  {design.isPublic ? (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          asChild
                          variant="ghost"
                          size="icon-sm"
                          aria-label="Open public link"
                        >
                          <Link href={`/d/${design.id}`} target="_blank">
                            <Icon icon={LinkIcon} />
                          </Link>
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>Open public link</TooltipContent>
                    </Tooltip>
                  ) : null}
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Duplicate design"
                        disabled={pending}
                        onClick={() => duplicate(design)}
                      >
                        <Icon icon={Copy} />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Duplicate</TooltipContent>
                  </Tooltip>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Delete design"
                        disabled={pending}
                        onClick={() => setDeleteTarget(design)}
                      >
                        <Icon icon={Trash2} />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Delete</TooltipContent>
                  </Tooltip>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="h2 font-light">Delete this design?</AlertDialogTitle>
            <AlertDialogDescription className="text-[14px] leading-6 text-graphite">
              “{deleteTarget?.title}” and its saved revisions are removed permanently.
              The public link stops working.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault()
                remove()
              }}
              disabled={pending}
              className="bg-alert text-white hover:bg-alert/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
