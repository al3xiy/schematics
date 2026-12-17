"use client"

import { Background, BackgroundVariant, ReactFlow, ReactFlowProvider } from "@xyflow/react"

import { ArchNode } from "@/components/editor/arch-node"
import { GroupNode } from "@/components/editor/group-node"
import { toFlow } from "@/lib/graph/flow-adapter"
import { dailyResearchAgent } from "@/lib/templates/daily-research-agent"

const nodeTypes = { arch: ArchNode, groupNode: GroupNode }
const flow = toFlow(dailyResearchAgent, { readOnly: true })

export function HeroDrawingInner() {
  return (
    <div className="hero-drawing relative h-full w-full overflow-hidden rounded-2xl border border-rule-strong bg-canvas">
      <ReactFlowProvider>
        <ReactFlow
          nodes={flow.nodes}
          edges={flow.edges}
          nodeTypes={nodeTypes}
          fitView
          fitViewOptions={{ padding: 24, maxZoom: 0.85 }}
          nodesDraggable={false}
          nodesConnectable={false}
          elementsSelectable={false}
          panOnDrag={false}
          zoomOnScroll={false}
          zoomOnPinch={false}
          zoomOnDoubleClick={false}
          preventScrolling={false}
          minZoom={0.1}
          maxZoom={1.2}
          proOptions={{ hideAttribution: true }}
          className="bg-canvas"
        >
          <Background
            id="dots"
            variant={BackgroundVariant.Dots}
            gap={24}
            size={1}
            color="#2c3037"
          />
        </ReactFlow>
      </ReactFlowProvider>
    </div>
  )
}
