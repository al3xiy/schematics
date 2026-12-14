import Link from "next/link"

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-svh bg-sheet">
      <header className="border-b border-rule">
        <div className="page-grid flex h-16 items-center">
          <Link
            href="/"
            className="text-[17px] leading-6 font-normal tracking-[0.01em] text-ink"
          >
            Schematics
          </Link>
        </div>
      </header>
      {children}
    </div>
  )
}
