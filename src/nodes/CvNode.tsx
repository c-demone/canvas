import { Handle, NodeResizer, Position, type Node, type NodeProps } from "@xyflow/react"
import { memo, type MouseEvent } from "react"
import { useStore } from "zustand"
import { rollUp, useCanvas, useStatus, useStatusCounts } from "../context"
import type { VisibleNode } from "../groups"
import { STATUSES } from "../types"
import { StatusMark } from "./StatusMark"

export type CvNodeData = { v: VisibleNode }
export type CvFlowNode = Node<CvNodeData, "cvNode">
export type CvGroupFlowNode = Node<CvNodeData, "cvGroup">

/**
 * Lines float to the facing side (see CvEdge), so the handles only give
 * React Flow somewhere to attach and, in edit mode, somewhere to start a line.
 */
function Handles({ connectable }: { connectable: boolean }) {
  return (
    <>
      <Handle type="target" position={Position.Left} className="cv-handle cv-handle--in" isConnectable={false} />
      <Handle type="source" position={Position.Right} className="cv-handle cv-handle--out" isConnectable={connectable} />
    </>
  )
}

/** A node: the frame, its status and the kind's body (label and subtitle by default). */
export const CvNode = memo(function CvNode({ data, selected }: NodeProps<CvFlowNode>) {
  const { mode } = useCanvas()
  const { node, kind } = data.v
  const status = useStatus(node.id)
  const Body = kind.component
  const body = Body ? (
    <Body node={node} status={status} selected={!!selected} mode={mode} />
  ) : (
    <>
      <b className="cv-node__label">{node.label}</b>
      {node.subtitle && <small className="cv-node__subtitle">{node.subtitle}</small>}
    </>
  )
  if (kind.frame === "full") {
    return (
      <div className={`cv-node-full ${kind.className ?? ""}`} data-status={status}>
        <Handles connectable={mode === "edit"} />
        {body}
      </div>
    )
  }
  return (
    <div
      className={`cv-node cv-kind--${kind.name} ${kind.className ?? ""} ${status ? `is-${status}` : ""} ${selected ? "is-selected" : ""}`}
      data-status={status}
      title={node.label}
    >
      <Handles connectable={mode === "edit"} />
      <StatusMark status={status} />
      <div className="cv-node__text">{body}</div>
    </div>
  )
})

/** Counts per status, worst first ("12 ◐ 30 ✓"), for a collapsed group's header. */
export function StatusCountsView({ ids }: { ids: readonly string[] }) {
  const counts = useStatusCounts(ids)
  const shown = STATUSES.filter((s) => counts[s] > 0)
  if (!shown.length) return null
  return (
    <span className="cv-counts" aria-label={shown.map((s) => `${counts[s]} ${s}`).join(", ")}>
      {shown.map((s) => (
        <span key={s} className={`cv-counts__item cv-status--${s}`}>
          <span className="cv-status__glyph" aria-hidden="true" />
          {counts[s]}
        </span>
      ))}
    </span>
  )
}

/**
 * A group: a header and a body its children sit in. Collapsible groups get a
 * ▸/▾ toggle; collapsed, the group is one box showing counts per status.
 */
export const CvGroup = memo(function CvGroup({ id, data, selected }: NodeProps<CvGroupFlowNode>) {
  const { mode, store } = useCanvas()
  const { node, kind, collapsed, members } = data.v
  const collapsible = !!kind.group?.collapsible
  const own = useStatus(node.id)
  const counts = useStatusCounts(collapsed ? members : [])
  const status = collapsed ? rollUp(counts) ?? own : own
  // Subscribing keeps the toggle in step if the app collapses the group through the store.
  useStore(store, (s) => s.collapsed[id])
  const toggle = (e: MouseEvent) => {
    e.stopPropagation()
    store.toggleCollapsed(id, collapsed)
  }
  const Body = kind.component
  return (
    <div
      className={`cv-group cv-kind--${kind.name} ${kind.className ?? ""} ${collapsed ? "is-collapsed" : ""} ${status ? `is-${status}` : ""} ${selected ? "is-selected" : ""}`}
      data-status={status}
    >
      {mode === "edit" && !collapsed && <NodeResizer isVisible={!!selected} minWidth={160} minHeight={100} lineClassName="cv-resize-line" handleClassName="cv-resize-corner" />}
      <Handles connectable={mode === "edit"} />
      <div className="cv-group__head">
        {collapsible && (
          <button className="cv-group__toggle nodrag" onClick={toggle} aria-expanded={!collapsed} aria-label={collapsed ? `Expand ${node.label}` : `Collapse ${node.label}`}>
            {collapsed ? "▸" : "▾"}
          </button>
        )}
        {collapsed && <StatusMark status={status} />}
        <span className="cv-group__label">{node.label}</span>
        {node.subtitle && <em className="cv-group__subtitle">{node.subtitle}</em>}
        {Body && <Body node={node} status={status} selected={!!selected} mode={mode} />}
      </div>
      {collapsed && <StatusCountsView ids={members} />}
    </div>
  )
})

export const nodeTypes = { cvNode: CvNode, cvGroup: CvGroup }
