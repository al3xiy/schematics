import Link from "next/link"

import { HeroDrawing } from "@/components/marketing/hero-drawing"
import { Button } from "@/components/ui/button"

export default function LandingPage() {
  return (
    <main className="relative">
      <section className="relative page-grid grid grid-cols-1 gap-12 py-16 md:grid-cols-12 md:gap-6 lg:py-24">
        <div className="flex flex-col justify-center gap-8 md:col-span-5">
          <div className="flex flex-col gap-6">
            <h1 className="display text-ink">
              Describe the product.
              <br />
              Get the architecture.
            </h1>
            <p className="max-w-[46ch] text-[15px] leading-6 text-graphite">
              Schematics is an AI architecture canvas. Chat with AI to build a full
              system diagram, draw freeform flowcharts, entity models and cloud
              architectures, document the decisions, and review single points of
              failure, missing caches and open boundaries.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button asChild>
              <Link href="/design/new">Start with AI</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/design/new">Open the board</Link>
            </Button>
          </div>
        </div>
        <div className="h-[380px] md:col-span-7 md:h-[520px]">
          <HeroDrawing />
        </div>
      </section>
    </main>
  )
}
