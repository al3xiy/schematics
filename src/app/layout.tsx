import type { Metadata } from "next"
import { Jost } from "next/font/google"

import "./globals.css"
import "@xyflow/react/dist/style.css"

import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

const jost = Jost({
  subsets: ["latin"],
  variable: "--font-jost",
  display: "swap",
})

export const metadata: Metadata = {
  title: {
    default: "Schematics — draw the system, find what breaks",
    template: "%s · Schematics",
  },
  description:
    "A canvas for software architecture. Place components, connect them, and review single points of failure, missing caches and open boundaries.",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className={cn("antialiased", jost.variable)}>
      <body className="min-h-svh bg-sheet text-ink">
        <TooltipProvider delayDuration={200}>
          {children}
          <Toaster
            position="top-right"
            offset={{ top: 72, right: 24 }}
            mobileOffset={{ top: 64, right: 16 }}
          />
        </TooltipProvider>
      </body>
    </html>
  )
}
