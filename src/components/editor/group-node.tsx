"use client"

import type { NodeProps } from "@xyflow/react"

import type { GroupFlowNode } from "@/lib/graph/flow-adapter"

export function GroupNode({ data }: NodeProps<GroupFlowNode>) {
  return (
    <div className="group-node">
      <span className="group-node__label">{data.label}</span>
    </div>
  )
}
