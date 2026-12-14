"use client"

import dynamic from "next/dynamic"
import { Skeleton } from "@/components/ui/skeleton"

const HeroDrawingInner = dynamic(
  () => import("./hero-drawing-inner").then((module) => module.HeroDrawingInner),
  {
    ssr: false,
    loading: () => (
      <div className="h-full w-full border border-rule-strong bg-sheet">
        <Skeleton className="h-full w-full rounded-none" />
      </div>
    ),
  },
)

export function HeroDrawing() {
  return <HeroDrawingInner />
}
