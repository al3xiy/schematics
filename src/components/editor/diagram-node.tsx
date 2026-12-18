"use client"

import { Handle, Position, type NodeProps } from "@xyflow/react"
import { DynamicIcon, iconNames, type IconName } from "lucide-react/dynamic"

import { Icon } from "@/components/icon"
import { CATALOG } from "@/lib/graph/catalog"
import type { DiagramFlowNode } from "@/lib/graph/flow-adapter"

const LUCIDE_NAMES = new Set<string>(iconNames)

export function DiagramNode({ data }: NodeProps<DiagramFlowNode>) {
  const entry = CATALOG[data.kind]
  const defaultIcon = entry?.icon
  const dynamicIcon =
    data.icon && LUCIDE_NAMES.has(data.icon) ? (data.icon as IconName) : null

  return (
    <div
      className={`diagram-node diagram-node--${data.kind}`}
      data-kind={data.kind}
      data-color={data.color}
      data-highlight={data.highlight ?? undefined}
    >
      <Handle type="target" position={Position.Left} id="in" />
      {data.kind === "decision" ? (
        <svg
          className="diagram-node__shape"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <polygon points="50,1.2 98.8,50 50,98.8 1.2,50" />
        </svg>
      ) : null}
      <div className="diagram-node__content">
        <span className="diagram-node__icon">
          {dynamicIcon ? (
            <DynamicIcon name={dynamicIcon} size={18} strokeWidth={1.25} />
          ) : (
            <Icon icon={defaultIcon} size={18} />
          )}
        </span>
        <span className="diagram-node__text">
          <span className="diagram-node__label">{data.label}</span>
          {data.detail ? (
            <span className="diagram-node__detail">{data.detail}</span>
          ) : null}
        </span>
      </div>
      <Handle type="source" position={Position.Right} id="out" />
    </div>
  )
}
