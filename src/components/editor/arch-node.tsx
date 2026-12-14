"use client"

import { Handle, Position, type NodeProps } from "@xyflow/react"

import { Icon } from "@/components/icon"
import { CATALOG } from "@/lib/graph/catalog"
import type { ArchFlowNode } from "@/lib/graph/flow-adapter"

export function ArchNode({ data }: NodeProps<ArchFlowNode>) {
  const entry = CATALOG[data.kind]
  if (!entry) return null

  return (
    <div className="arch-node" data-highlight={data.highlight ?? undefined}>
      <Handle type="target" position={Position.Left} id="in" />
      <Icon icon={entry.icon} size={18} className="arch-node__icon" />
      <div className="flex min-w-0 flex-col">
        <span className="arch-node__label">{data.label}</span>
        <span className="arch-node__kind">{entry.label}</span>
      </div>
      {data.props.replicas > 1 ? (
        <span className="arch-node__replicas" aria-label={`${data.props.replicas} replicas`}>
          ×{data.props.replicas}
        </span>
      ) : null}
      <Handle type="source" position={Position.Right} id="out" />
    </div>
  )
}
