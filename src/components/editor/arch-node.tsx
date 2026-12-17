"use client"

import { Handle, Position, type NodeProps } from "@xyflow/react"

import { Icon } from "@/components/icon"
import { CATALOG } from "@/lib/graph/catalog"
import type { ArchFlowNode } from "@/lib/graph/flow-adapter"

export function ArchNode({ data }: NodeProps<ArchFlowNode>) {
  const entry = CATALOG[data.kind]
  if (!entry) return null
  const subtitle = data.technology || null

  return (
    <div
      className="arch-node"
      data-kind={data.kind}
      data-color={data.color}
      data-highlight={data.highlight ?? undefined}
    >
      <Handle type="target" position={Position.Left} id="in" />
      <span className="arch-node__icon">
        <Icon icon={entry.icon} size={18} />
      </span>
      <span className="arch-node__text">
        <span className="arch-node__label">{data.label}</span>
        {subtitle ? <span className="arch-node__kind">{subtitle}</span> : null}
      </span>
      {data.props.replicas > 1 ? (
        <span className="arch-node__replicas" aria-label={`${data.props.replicas} replicas`}>
          ×{data.props.replicas}
        </span>
      ) : null}
      <Handle type="source" position={Position.Right} id="out" />
    </div>
  )
}
