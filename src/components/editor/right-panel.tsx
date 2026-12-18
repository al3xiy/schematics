"use client"

import { PanelRightClose } from "lucide-react"

import { Icon } from "@/components/icon"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ChatPanel } from "./chat-panel"
import { PropertiesPanel } from "./properties-panel"
import { ReviewPanel } from "./review-panel"
import { TradeoffsPanel } from "./tradeoffs-panel"

export type RightTab = "chat" | "properties" | "review" | "tradeoffs"

interface RightPanelProps {
  activeTab: RightTab
  onTabChange: (tab: RightTab) => void
  isAuthenticated: boolean
  designId?: string
  onRequireAuth?: () => void
  readOnly?: boolean
  onCollapse?: () => void
}

export function RightPanel({
  activeTab,
  onTabChange,
  isAuthenticated,
  designId,
  onRequireAuth,
  readOnly = false,
  onCollapse,
}: RightPanelProps) {
  return (
    <Tabs
      value={activeTab}
      onValueChange={(value) => onTabChange(value as RightTab)}
      className="flex h-full flex-col gap-0 bg-panel"
    >
      <div className="flex shrink-0 items-stretch border-b border-rule bg-panel">
        <TabsList
          variant="line"
          className="grid h-11 min-w-0 flex-1 grid-cols-4 justify-stretch rounded-none border-0 bg-panel p-0"
        >
          <TabsTrigger
            value="chat"
            className="rounded-none px-1 text-[12px] font-normal data-active:font-normal"
          >
            AI Chat
          </TabsTrigger>
          <TabsTrigger
            value="properties"
            className="rounded-none px-1 text-[12px] font-normal data-active:font-normal"
          >
            Properties
          </TabsTrigger>
          <TabsTrigger
            value="review"
            className="rounded-none px-1 text-[12px] font-normal data-active:font-normal"
          >
            Review
          </TabsTrigger>
          <TabsTrigger
            value="tradeoffs"
            className="rounded-none px-1 text-[12px] font-normal data-active:font-normal"
          >
            Trade-offs
          </TabsTrigger>
        </TabsList>
        {onCollapse ? (
          <button
            type="button"
            onClick={onCollapse}
            aria-label="Collapse panel"
            title="Collapse panel"
            className="flex w-9 shrink-0 items-center justify-center border-l border-rule text-graphite transition-colors hover:bg-elevated hover:text-ink"
          >
            <Icon icon={PanelRightClose} size={15} />
          </button>
        ) : null}
      </div>

      <TabsContent value="chat" className="min-h-0 flex-1 overflow-hidden">
        <ChatPanel
          isAuthenticated={isAuthenticated}
          designId={designId}
          onRequireAuth={onRequireAuth}
          readOnly={readOnly}
        />
      </TabsContent>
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
