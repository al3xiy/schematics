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
    default: "Schematics — describe the product, get the architecture",
    template: "%s · Schematics",
  },
  description:
    "An AI architecture canvas. Describe the product in AI chat and get a complete system diagram, then edit, document, review and export it.",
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
