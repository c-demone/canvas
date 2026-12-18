import { Handle, NodeResizer, Position, type Node, type NodeProps } from "@xyflow/react"
import { memo, type CSSProperties, type MouseEvent } from "react"
import { useStore } from "zustand"
import { rollUp, useCanvas, useStatus, useStatusCounts } from "../context"
import type { VisibleNode } from "../groups"
import { PORT_PAD, PORT_ROW } from "../layout"
import { IN, OUT, portColor, portKind } from "../ports"
import type { Port } from "../types"
import { STATUSES } from "../types"
import { StatusMark } from "./StatusMark"

export type CvNodeData = { v: VisibleNode }
export type CvFlowNode = Node<CvNodeData, "cvNode">
export type CvGroupFlowNode = Node<CvNodeData, "cvGroup">

/**
 * Lines float to the facing side (see CvEdge), so the handles only give
 * React Flow somewhere to attach and, in edit mode, somewhere to start a line.
 */
function Handles({ connectable, ported }: { connectable: boolean; ported?: boolean }) {
  // with ports on the sides, a plain "waits for" line starts from the bottom edge
  return (
    <>
      <Handle type="target" position={ported ? Position.Top : Position.Left} className="cv-handle cv-handle--in" isConnectable={false} />
      <Handle type="source" position={ported ? Position.Bottom : Position.Right} className="cv-handle cv-handle--out" isConnectable={connectable} />
    </>
  )
}

/** Input and output rows under the node's head, each with its dot on the edge. */
function Ports({ ins, outs, top, connectable }: { ins: Port[]; outs: Port[]; top: number; connectable: boolean }) {
  const rows = Math.max(ins.length, outs.length)
  const y = (i: number) => top + PORT_PAD + i * PORT_ROW + PORT_ROW / 2
  return (
    <>
      <div className="cv-ports" style={{ height: rows * PORT_ROW + PORT_PAD * 2, paddingTop: PORT_PAD }}>
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="cv-ports__row" style={{ height: PORT_ROW }}>
            <span className="cv-ports__in">{ins[i] ? ins[i].label ?? ins[i].id : ""}</span>
            <span className="cv-ports__out">{outs[i] ? outs[i].label ?? outs[i].id : ""}</span>
          </div>
        ))}
      </div>
      {ins.map((p, i) => (
        <Handle key={`in:${p.id}`} id={IN + p.id} type="target" position={Position.Left}
          className={`cv-port cv-port--in cv-port--${portKind(p.kind)}`} title={`${p.label ?? p.id}${p.kind ? ` · ${p.kind}` : ""} (in)`}
          style={{ top: y(i), "--cv-port-color": portColor(p.kind) } as CSSProperties}
          isConnectable={connectable} isConnectableStart={false} isConnectableEnd={connectable} />
      ))}
      {outs.map((p, i) => (
        <Handle key={`out:${p.id}`} id={OUT + p.id} type="source" position={Position.Right}
          className={`cv-port cv-port--out cv-port--${portKind(p.kind)}`} title={`${p.label ?? p.id}${p.kind ? ` · ${p.kind}` : ""} (out)`}
          style={{ top: y(i), "--cv-port-color": portColor(p.kind) } as CSSProperties}
          isConnectable={connectable} isConnectableStart={connectable} isConnectableEnd={false} />
      ))}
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
  const ins = node.ports?.in ?? []
  const outs = node.ports?.out ?? []
  const ported = ins.length + outs.length > 0
  const edit = mode === "edit"
  if (kind.frame === "full") {
    return (
      <div className={`cv-node-full ${kind.className ?? ""}`} data-status={status}>
        <Handles connectable={edit} ported={ported} />
        {body}
        {ported && <Ports ins={ins} outs={outs} top={kind.height} connectable={edit} />}
      </div>
    )
  }
  const cls = `cv-node cv-kind--${kind.name} ${kind.className ?? ""} ${status ? `is-${status}` : ""} ${selected ? "is-selected" : ""}`
  if (!ported) {
    return (
      <div className={cls} data-status={status} title={node.label}>
        <Handles connectable={edit} />
        <StatusMark status={status} />
        <div className="cv-node__text">{body}</div>
      </div>
    )
  }
  return (
    <div className={`${cls} has-ports`} data-status={status}>
      <Handles connectable={edit} ported />
      <div className="cv-node__head" style={{ height: kind.height }} title={node.label}>
        <StatusMark status={status} />
        <div className="cv-node__text">{body}</div>
      </div>
      <Ports ins={ins} outs={outs} top={kind.height} connectable={edit} />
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
