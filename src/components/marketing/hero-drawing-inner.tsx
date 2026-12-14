"use client"

import { Background, BackgroundVariant, ReactFlow, ReactFlowProvider } from "@xyflow/react"

import { TitleBlock } from "@/components/editor/title-block"
import { ArchNode } from "@/components/editor/arch-node"
import { GroupNode } from "@/components/editor/group-node"
import { toFlow } from "@/lib/graph/flow-adapter"
import { ragChatbot } from "@/lib/templates/rag-chatbot"

const nodeTypes = { arch: ArchNode, groupNode: GroupNode }
const flow = toFlow(ragChatbot, { readOnly: true })

export function HeroDrawingInner() {
  return (
    <div className="hero-drawing relative h-full w-full border border-rule bg-sheet">
      <div className="pointer-events-none absolute inset-4 z-10 border border-rule-strong" />
      <ReactFlowProvider>
        <ReactFlow
          nodes={flow.nodes}
          edges={flow.edges}
          nodeTypes={nodeTypes}
          fitView
          fitViewOptions={{ padding: 24, maxZoom: 0.9 }}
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
          className="bg-sheet"
        >
          <Background
            id="minor"
            variant={BackgroundVariant.Lines}
            gap={16}
            lineWidth={1}
            color="#E3E7EC"
          />
          <Background
            id="major"
            variant={BackgroundVariant.Lines}
            gap={80}
            lineWidth={1}
            color="rgba(197, 204, 213, 0.6)"
          />
        </ReactFlow>
      </ReactFlowProvider>
      <TitleBlock
        title="RAG chatbot"
        tier="10k"
        revision={1}
        savedAt={new Date("2026-12-14T09:00:00Z")}
        author="Schematics"
      />
    </div>
  )
}
