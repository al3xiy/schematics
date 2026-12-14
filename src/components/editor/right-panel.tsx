"use client"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { PropertiesPanel } from "./properties-panel"
import { ReviewPanel } from "./review-panel"
import { TradeoffsPanel } from "./tradeoffs-panel"

export type RightTab = "properties" | "review" | "tradeoffs"

interface RightPanelProps {
  activeTab: RightTab
  onTabChange: (tab: RightTab) => void
  isAuthenticated: boolean
  designId?: string
  onRequireAuth?: () => void
  readOnly?: boolean
}

export function RightPanel({
  activeTab,
  onTabChange,
  isAuthenticated,
  designId,
  onRequireAuth,
  readOnly = false,
}: RightPanelProps) {
  return (
    <Tabs
      value={activeTab}
      onValueChange={(value) => onTabChange(value as RightTab)}
      className="flex h-full flex-col gap-0 bg-sheet"
    >
      <TabsList
        variant="line"
        className="grid h-10 w-full shrink-0 grid-cols-3 justify-stretch rounded-none border-b border-rule bg-transparent p-0"
      >
        <TabsTrigger
          value="properties"
          className="rounded-none px-1 text-[13px] font-normal data-active:font-normal"
        >
          Properties
        </TabsTrigger>
        <TabsTrigger
          value="review"
          className="rounded-none px-1 text-[13px] font-normal data-active:font-normal"
        >
          Review
        </TabsTrigger>
        <TabsTrigger
          value="tradeoffs"
          className="rounded-none px-1 text-[13px] font-normal data-active:font-normal"
        >
          Trade-offs
        </TabsTrigger>
      </TabsList>

      <TabsContent value="properties" className="min-h-0 flex-1 overflow-hidden">
        <div className="h-full overflow-y-auto">
          <PropertiesPanel readOnly={readOnly} />
        </div>
      </TabsContent>
      <TabsContent value="review" className="min-h-0 flex-1 overflow-hidden">
        <ReviewPanel
          isAuthenticated={isAuthenticated}
          designId={designId}
          onRequireAuth={onRequireAuth}
          readOnly={readOnly}
        />
      </TabsContent>
      <TabsContent value="tradeoffs" className="min-h-0 flex-1 overflow-hidden">
        <TradeoffsPanel
          isAuthenticated={isAuthenticated}
          onRequireAuth={onRequireAuth}
        />
      </TabsContent>
    </Tabs>
  )
}
