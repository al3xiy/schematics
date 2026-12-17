"use client"

import type { NodeProps } from "@xyflow/react"
import { Boxes, Layers } from "lucide-react"

import { Icon } from "@/components/icon"
import type { GroupFlowNode } from "@/lib/graph/flow-adapter"

export function GroupNode({ data }: NodeProps<GroupFlowNode>) {
  const GroupIcon = data.type === "container" ? Layers : Boxes
  return (
    <div className="group-node" data-color={data.color} data-group-type={data.type}>
      <div className="group-node__label">
        <Icon icon={GroupIcon} size={13} />
        <span>{data.label}</span>
      </div>
    </div>
  )
}
