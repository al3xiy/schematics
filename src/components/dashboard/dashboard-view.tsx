"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useMemo, useState, useTransition } from "react"
import { formatDistanceToNow } from "date-fns"
import {
  Check,
  Copy,
  ExternalLink,
  FolderOpen,
  Link as LinkIcon,
  Map,
  MessageSquare,
  MoreHorizontal,
  Search,
  Shapes,
  Trash2,
  Users,
  Workflow,
} from "lucide-react"
import { toast } from "sonner"

import { deleteDesign, duplicateDesign, togglePublic } from "@/app/actions/designs"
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
export interface DesignRowData {
  id: string
  title: string
  scaleTier: string
  scaleTierLabel: string
  isPublic: boolean
  revision: number
  createdAt: string
  updatedAt: string
  nodeCount: number
}

interface DashboardViewProps {
  designs: DesignRowData[]
  userName: string
}

type FilterTab = "all" | "recents" | "private"

const QUICK_ACTIONS = [
  {
    id: "canvas",
    title: "Create a Canvas File",
    href: "/design/new",
    icon: Shapes,
  },
  {
    id: "catalog",
    title: "Open Diagram Catalog",
    href: "/design/new",
    icon: Map,
    opensCatalog: true,
  },
  {
    id: "ai",
    title: "Generate an AI Diagram",
    href: "/design/new",
    icon: MessageSquare,
  },
  {
    id: "mcp",
    title: "Connect Schematics MCP",
    href: "#mcp",
    icon: Workflow,
  },
] as const

function relative(value: string) {
  try {
    return formatDistanceToNow(new Date(value), { addSuffix: true })
  } catch {
    return "—"
  }
}

export function DashboardView({ designs, userName }: DashboardViewProps) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [tab, setTab] = useState<FilterTab>("all")
  const [query, setQuery] = useState("")
  const [deleteTarget, setDeleteTarget] = useState<DesignRowData | null>(null)
  const [mcpOpen, setMcpOpen] = useState(false)
  const [copied, setCopied] = useState(false)

  const recentIds = useMemo(
    () => new Set(designs.slice(0, 10).map((design) => design.id)),
    [designs],
  )

  const filtered = useMemo(() => {
    const normalised = query.trim().toLowerCase()
    return designs.filter((design) => {
      if (normalised && !design.title.toLowerCase().includes(normalised)) return false
      if (tab === "private" && design.isPublic) return false
      if (tab === "recents" && !recentIds.has(design.id)) return false
      return true
    })
  }, [designs, query, tab, recentIds])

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

  const copyArtifact = (design: DesignRowData) => {
    startTransition(async () => {
      if (!design.isPublic) {
        const shared = await togglePublic({ designId: design.id, isPublic: true })
        if (!shared.ok) {
          toast.error(shared.error)
          return
        }
      }
      const base = (process.env.NEXT_PUBLIC_APP_URL || window.location.origin).replace(
        /\/$/,
        "",
      )
      try {
        await navigator.clipboard.writeText(`${base}/d/${design.id}`)
        toast.success("Artifact link copied")
      } catch {
        toast.error("Couldn't copy the link.")
      }
      router.refresh()
    })
  }

  const copyMcp = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/api/mcp`)
      setCopied(true)
      toast.success("MCP URL copied")
      setTimeout(() => setCopied(false), 1800)
    } catch {
      toast.error("Couldn't copy the URL.")
    }
  }

  const handleQuickAction = (action: (typeof QUICK_ACTIONS)[number]) => {
    if (action.id === "mcp") {
      setMcpOpen(true)
      return
    }
    if (action.id === "catalog") {
      try {
        window.sessionStorage.setItem("schematics:insert", "catalog")
      } catch {
        // ignore storage access failures
      }
      router.push("/design/new")
      return
    }
    router.push(action.href)
  }

  const initial = (userName || "A").slice(0, 1).toUpperCase()

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-4 px-8 pt-6">
        <div className="flex items-center gap-1 rounded-lg border border-rule-strong bg-elevated p-0.5">
          {(
            [
              ["all", "All"],
              ["recents", "Recents"],
              ["private", "Private Files"],
            ] as [FilterTab, string][]
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setTab(value)}
              className={`rounded-md px-3 py-1.5 text-[12px] transition-colors ${
                tab === value
                  ? "bg-panel-hover text-ink"
                  : "text-graphite hover:text-ink"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-1 items-center justify-end gap-2">
          <div className="relative w-full max-w-[300px]">
            <Icon
              icon={Search}
              size={14}
              className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-graphite"
            />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search"
              aria-label="Search files"
              className="h-9 border-rule bg-elevated pl-8 pr-12 text-[12px]"
            />
            <span className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 rounded border border-rule-strong px-1.5 py-0.5 text-[10px] text-graphite">
              Ctrl K
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              if (typeof window !== "undefined") {
                void navigator.clipboard.writeText(window.location.origin)
                toast.success("Invite link copied")
              }
            }}
            className="flex h-9 items-center gap-1.5 rounded-lg border border-rule-strong bg-elevated px-3 text-[12px] text-ink hover:border-node-blue"
          >
            <Icon icon={Users} size={14} />
            Invite
          </button>
          <Link
            href="/design/new"
            className="flex h-9 items-center gap-1.5 rounded-lg bg-node-blue px-3 text-[12px] font-medium whitespace-nowrap text-white hover:opacity-90"
          >
            <Icon icon={MessageSquare} size={14} />
            Schematics AI
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 px-8 py-6 sm:grid-cols-2 xl:grid-cols-4">
        {QUICK_ACTIONS.map((action) => {
          const ActionIcon = action.icon
          return (
            <button
              key={action.id}
              type="button"
              onClick={() => handleQuickAction(action)}
              className="flex h-[118px] flex-col items-center justify-center gap-3 rounded-xl border border-rule bg-panel px-4 text-center transition-colors hover:border-rule-strong hover:bg-elevated"
            >
              <ActionIcon size={24} strokeWidth={1.25} className="text-ink" />
              <span className="text-[13px] text-ink">{action.title}</span>
            </button>
          )
        })}
      </div>

      <div className="min-h-0 flex-1 overflow-auto px-8 pb-10">
        {designs.length === 0 ? (
          <div className="flex flex-col items-start gap-4 border-t border-rule py-14">
            <h2 className="text-[18px] font-normal text-ink">No files yet</h2>
            <p className="max-w-[46ch] text-[13px] leading-5 text-graphite">
              Create a blank canvas, open the Diagram Catalog from the insert menu, or
              describe a product in AI chat.
            </p>
            <Button asChild>
              <Link href="/design/new">New File</Link>
            </Button>
          </div>
        ) : (
          <div className="border-t border-rule">
            <Table>
              <TableHeader>
                <TableRow className="border-b border-rule hover:bg-transparent">
                  <TableHead className="h-10 pl-2 text-[11px] font-normal tracking-wide text-graphite uppercase">
                    Name
                  </TableHead>
                  <TableHead className="h-10 text-[11px] font-normal tracking-wide text-graphite uppercase">
                    Location
                  </TableHead>
                  <TableHead className="h-10 text-[11px] font-normal tracking-wide text-graphite uppercase">
                    Created
                  </TableHead>
                  <TableHead className="h-10 text-[11px] font-normal tracking-wide text-graphite uppercase">
                    Edited
                  </TableHead>
                  <TableHead className="h-10 text-[11px] font-normal tracking-wide text-graphite uppercase">
                    Comments
                  </TableHead>
                  <TableHead className="h-10 text-[11px] font-normal tracking-wide text-graphite uppercase">
                    Author
                  </TableHead>
                  <TableHead className="h-10 pr-2 text-right text-[11px] font-normal text-graphite" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((design) => (
                  <TableRow
                    key={design.id}
                    className="group border-rule hover:bg-elevated/60"
                  >
                    <TableCell className="py-3 pl-2">
                      <Link
                        href={`/design/${design.id}`}
                        className="flex items-center gap-2.5 text-ink no-underline"
                      >
                        <Icon icon={FolderOpen} size={15} className="text-graphite" />
                        <span className="text-[13px] font-medium">{design.title}</span>
                        {design.isPublic ? (
                          <Badge variant="secondary" className="text-[10px]">
                            Public
                          </Badge>
                        ) : null}
                      </Link>
                    </TableCell>
                    <TableCell className="py-3 text-[12px] text-graphite">
                      {design.isPublic ? "Public" : "Private"}
                    </TableCell>
                    <TableCell className="py-3 text-[12px] text-graphite">
                      {relative(design.createdAt)}
                    </TableCell>
                    <TableCell className="py-3 text-[12px] text-graphite">
                      {relative(design.updatedAt)}
                    </TableCell>
                    <TableCell className="py-3 text-[12px] text-graphite">0</TableCell>
                    <TableCell className="py-3">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-node-blue text-[10px] font-medium text-white">
                        {initial}
                      </span>
                    </TableCell>
                    <TableCell className="py-3 pr-2 text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Actions for ${design.title}`}
                            className="rounded-lg opacity-70 group-hover:opacity-100"
                          >
                            <Icon icon={MoreHorizontal} size={16} />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48">
                          <DropdownMenuItem asChild>
                            <Link href={`/design/${design.id}`}>
                              <Icon icon={ExternalLink} size={14} />
                              Open editor
                            </Link>
                          </DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => copyArtifact(design)}>
                            <Icon icon={LinkIcon} size={14} />
                            Copy artifact link
                          </DropdownMenuItem>
                          {design.isPublic ? (
                            <DropdownMenuItem asChild>
                              <a href={`/d/${design.id}`} target="_blank" rel="noreferrer">
                                <Icon icon={ExternalLink} size={14} />
                                Open public link
                              </a>
                            </DropdownMenuItem>
                          ) : null}
                          <DropdownMenuItem
                            disabled={pending}
                            onSelect={() => duplicate(design)}
                          >
                            <Icon icon={Copy} size={14} />
                            Duplicate
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            variant="destructive"
                            onSelect={() => setDeleteTarget(design)}
                          >
                            <Icon icon={Trash2} size={14} />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {filtered.length === 0 ? (
              <p className="py-10 text-[13px] text-graphite">
                No files match this filter.
              </p>
            ) : null}
          </div>
        )}
      </div>

      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="h2 font-light">Delete this file?</AlertDialogTitle>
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

      <Dialog open={mcpOpen} onOpenChange={setMcpOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Connect Schematics MCP</DialogTitle>
            <DialogDescription>
              Give coding agents access to your Schematics diagrams with the MCP
              endpoint. Copy the URL below and add it to your agent configuration.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center gap-2 rounded-lg border border-rule-strong bg-elevated px-3 py-2">
            <code className="min-w-0 flex-1 truncate text-[12px] text-ink">
              {typeof window !== "undefined" ? `${window.location.origin}/api/mcp` : "/api/mcp"}
            </code>
            <Button variant="outline" size="sm" onClick={() => void copyMcp()}>
              <Icon icon={copied ? Check : Copy} size={14} />
              {copied ? "Copied" : "Copy"}
            </Button>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMcpOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
