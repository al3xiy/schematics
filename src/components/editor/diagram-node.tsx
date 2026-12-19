"use client"

import { Handle, Position, type NodeProps } from "@xyflow/react"

import type { DiagramFlowNode } from "@/lib/graph/flow-adapter"
import { DiagramIcon } from "./diagram-icon"

export function DiagramNode({ data }: NodeProps<DiagramFlowNode>) {
  const architecture = Boolean(data.architecture)
  const actor = data.kind === "actor"

  return (
    <div
      className={`diagram-node diagram-node--${data.kind} ${
        architecture ? "diagram-node--arch" : ""
      } ${architecture && actor ? "diagram-node--arch-actor" : ""}`}
      data-kind={data.kind}
      data-color={data.color}
      data-tier={data.tier}
      data-highlight={data.highlight ?? undefined}
    >
      <Handle type="target" position={Position.Left} id="in" />
      {data.kind === "decision" && !architecture ? (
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
          <DiagramIcon
            kind={data.kind}
            icon={data.icon}
            label={data.label}
            tier={data.tier}
            size={architecture && actor ? 22 : 18}
          />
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
