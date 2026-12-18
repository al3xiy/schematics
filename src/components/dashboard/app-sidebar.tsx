"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useEffect } from "react"
import {
  ChevronDown,
  LayoutGrid,
  Palette,
  Plus,
  Settings,
} from "lucide-react"

import { Icon } from "@/components/icon"

interface AppSidebarProps {
  user: {
    name: string
    email: string
    role?: string | null
  }
}

export function AppSidebar({ user }: AppSidebarProps) {
  const pathname = usePathname()
  const router = useRouter()
  const firstName = (user.name || user.email.split("@")[0] || "You").split(" ")[0]

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.altKey && event.key.toLowerCase() === "n") {
        event.preventDefault()
        router.push("/design/new")
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [router])

  const navItems = [
    { href: "/dashboard", label: "Files", shortcut: "A", icon: LayoutGrid },
    { href: "/custom-styles", label: "Custom Styles", shortcut: "S", icon: Palette },
    { href: "/settings", label: "Settings", shortcut: ",", icon: Settings },
  ]

  return (
    <aside className="flex w-[232px] shrink-0 flex-col border-r border-rule bg-panel">
      <div className="flex h-16 items-center gap-2 px-4">
        <span className="grid h-6 w-6 grid-cols-2 gap-0.5 overflow-hidden rounded-[5px] p-0.5">
          <span className="rounded-[1px] bg-node-blue" />
          <span className="rounded-[1px] bg-node-red" />
          <span className="rounded-[1px] bg-node-green" />
          <span className="rounded-[1px] bg-node-yellow" />
        </span>
        <Link
          href="/dashboard"
          className="flex min-w-0 items-center gap-1 text-[15px] leading-5 font-medium text-ink"
        >
          <span className="truncate">{firstName}</span>
          <ChevronDown size={13} className="shrink-0 text-graphite" />
        </Link>
      </div>

      <nav className="flex flex-col gap-1 px-2" aria-label="Workspace">
        {navItems.map((item) => {
          const active =
            item.href === "/custom-styles"
              ? pathname.startsWith("/custom-styles")
              : pathname === item.href
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 text-[13px] transition-colors ${
                active
                  ? "border-rule-strong bg-elevated text-ink"
                  : "border-transparent text-graphite hover:bg-elevated/60 hover:text-ink"
              }`}
            >
              <Icon icon={item.icon} size={15} />
              <span className="flex-1">{item.label}</span>
              <span className="text-[11px] text-graphite/70">{item.shortcut}</span>
            </Link>
          )
        })}
      </nav>

      <div className="mt-6 flex flex-col gap-2 px-4">
        <p className="text-[10px] font-medium tracking-wide text-graphite uppercase">
          Account
        </p>
        <p className="truncate text-[12px] text-graphite" title={user.email}>
          {user.email}
        </p>
        {user.role === "superuser" ? (
          <span className="w-fit rounded-md border border-node-blue/50 bg-node-blue/10 px-1.5 py-0.5 text-[10px] text-node-blue">
            Superuser
          </span>
        ) : null}
      </div>

      <div className="mt-auto p-3">
        <Link
          href="/design/new"
          className="flex h-11 items-center gap-2 rounded-lg bg-node-blue px-3 text-[13px] font-medium text-white transition-opacity hover:opacity-90"
        >
          <Icon icon={Plus} size={16} />
          <span className="flex-1">New File</span>
          <span className="text-[10px] text-white/70">Alt N</span>
        </Link>
      </div>
    </aside>
  )
}
