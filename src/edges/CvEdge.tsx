import { BaseEdge, getBezierPath, Position, useInternalNode, useNodesStore, type Edge, type EdgeProps, type InternalNode, type NodesStore } from "@xyflow/react"
import { memo, useCallback, useMemo } from "react"
import { useStore } from "zustand"
import { useCanvas } from "../context"
import { arrowPath, floatingEnds, flowEnds, type Rect, type Side } from "../floating"
import { portColor, portKind } from "../ports"
import type { CvNodeData } from "../nodes/CvNode"
import type { ResolvedEdgeKind } from "../registry"
import { labelPoint, roundedPath, routeAround } from "../route"
import type { CSSProperties } from "react"

export type CvEdgeData = {
  kind: ResolvedEdgeKind
  /** The original target nodes (several when the line enters a collapsed group). */
  targets: string[]
  count: number
  title?: string
  /** Left-to-right layout: lines leave the right side and enter the left. */
  flow: boolean
  /** A line between ports: it runs from the output's dot to the input's, in the port's colour. */
  port?: { kind?: string }
}
export type CvFlowEdge = Edge<CvEdgeData, "cv">

const POS: Record<Side, Position> = { top: Position.Top, right: Position.Right, bottom: Position.Bottom, left: Position.Left }

function rect(n: InternalNode): Rect {
  const p = n.internals.positionAbsolute
  return { x: p.x, y: p.y, w: n.measured.width ?? n.width ?? 0, h: n.measured.height ?? n.height ?? 0 }
}

/** Above this many nodes lines aren't routed round boxes (each line would watch every box). */
const ROUTE_LIMIT = 300
const NONE: Rect[] = []

/** The boxes a line between `source` and `target` should keep clear of. */
function useObstacles(source: string, target: string): Rect[] {
  // a string, so the store's equality check (Object.is) re-renders only when a box moves
  const pick = useCallback((st: NodesStore) => {
    if (st.nodeLookup.size > ROUTE_LIMIT) return ""
    let sig = ""
    for (const n of st.nodeLookup.values()) {
      if (n.id === source || n.id === target || n.hidden) continue
      // an open group holds other boxes: lines run inside it
      if (n.type === "cvGroup" && !(n.data as CvNodeData).v.collapsed) continue
      const r = rect(n)
      sig += `${r.x},${r.y},${r.w},${r.h};`
    }
    return sig
  }, [source, target])
  const sig = useNodesStore(pick)
  return useMemo(() => sig ? sig.slice(0, -1).split(";").map((q) => {
    const [x, y, w, h] = q.split(",").map(Number)
    return { x, y, w, h }
  }) : NONE, [sig])
}

/**
 * A typed line: stroke and arrowhead from its kind, floating ends, and the
 * active look (`--cv-edge-active`) while one of its targets is running.
 */
export const CvEdge = memo(function CvEdge(props: EdgeProps<CvFlowEdge>) {
  const { store } = useCanvas()
  const data = props.data!
  const from = useInternalNode(props.source)
  const to = useInternalNode(props.target)
  const active = useStore(store, (s) => data.targets.some((t) => s.status[t] === "running"))
  const obstacles = useObstacles(props.source, props.target)
  if (!from || !to) return null
  // between ports: React Flow has placed both ends on the handles
  const { s, t } = data.port
    ? { s: { x: props.sourceX, y: props.sourceY, side: "right" as Side }, t: { x: props.targetX, y: props.targetY, side: "left" as Side } }
    : data.flow ? flowEnds(rect(from), rect(to)) : floatingEnds(rect(from), rect(to))
  // a left-to-right line goes round any box in its way
  const route = s.side === "right" && t.side === "left" ? routeAround(s, t, obstacles) : null
  let path: string, labelX: number, labelY: number
  if (route) {
    path = roundedPath(route)
    ;({ x: labelX, y: labelY } = labelPoint(route))
  } else {
    ;[path, labelX, labelY] = getBezierPath({
      sourceX: s.x, sourceY: s.y, sourcePosition: POS[s.side],
      targetX: t.x, targetY: t.y, targetPosition: POS[t.side],
    })
  }
  const title = data.title ?? (data.count > 1 ? `${data.count} ${data.kind.name} edges` : undefined)
  return (
    <g className={`cv-edge cv-edge--${data.kind.name} cv-stroke--${data.kind.stroke} ${data.kind.className ?? ""} ${active ? "is-active" : ""} ${data.port ? `cv-edge--port cv-port--${portKind(data.port.kind)}` : ""}`}
      style={data.port ? { "--cv-edge": portColor(data.port.kind) } as CSSProperties : undefined}>
      <BaseEdge id={props.id} path={path} label={props.label} labelX={labelX} labelY={labelY}
        labelBgPadding={[4, 2]} labelBgBorderRadius={3} interactionWidth={0} />
      {data.kind.arrow && <path d={arrowPath(t)} className="cv-edge__arrow" />}
      <path d={path} fill="none" stroke="transparent" strokeWidth={14} className="react-flow__edge-interaction">
        {title && <title>{title}</title>}
      </path>
    </g>
  )
})

export const edgeTypes = { cv: CvEdge }
