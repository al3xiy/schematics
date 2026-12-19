"use client"

import type { NodeProps } from "@xyflow/react"
import { Boxes, Layers } from "lucide-react"

import { Icon } from "@/components/icon"
import type { GroupFlowNode } from "@/lib/graph/flow-adapter"
import { DiagramIcon } from "./diagram-icon"

export function GroupNode({ data }: NodeProps<GroupFlowNode>) {
  if (data.frame) {
    return (
      <div className="group-node group-node--frame" data-frame="true">
        <div className="group-node__tab">
          <span className="group-node__tab-dot" aria-hidden="true" />
          <span>{data.label}</span>
        </div>
      </div>
    )
  }

  const GroupIcon = data.type === "container" ? Layers : Boxes
  return (
    <div
      className="group-node"
      data-color={data.color}
      data-group-type={data.type}
      data-tier={data.tier}
    >
      <div className="group-node__label">
        {data.tier ? (
          <DiagramIcon kind="step" tier={data.tier} size={13} />
        ) : (
          <Icon icon={GroupIcon} size={13} />
        )}
        <span>{data.label}</span>
      </div>
    </div>
  )
}
