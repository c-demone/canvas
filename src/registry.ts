import type { ComponentType } from "react"
import type { CanvasNode, Status } from "./types"

/** What a node kind's body component receives. The package draws the frame, status and handles around it. */
export interface NodeBodyProps<D = Record<string, unknown>> {
  node: CanvasNode<D>
  status: Status | undefined
  selected: boolean
  mode: "view" | "edit"
}

export interface GroupOptions {
  /** Shows a ▸/▾ toggle; a collapsed group is drawn as one box. */
  collapsible?: boolean
  /** Collapse when the group first appears (for example a sweep with many jobs). */
  collapsed?: boolean | ((childCount: number) => boolean)
}

export interface NodeKind {
  /** Replaces the default body (label, subtitle). Leave out for the default. */
  component?: ComponentType<NodeBodyProps>
  /**
   * "full" leaves the whole node to `component` (no frame, no status mark);
   * handles are still added so lines can reach it.
   */
  frame?: "default" | "full"
  width?: number
  height?: number
  /** Makes this kind a group (container). */
  group?: boolean | GroupOptions
  /** Extra class on the node's root, for theme rules. */
  className?: string
}

export interface EdgeKind {
  stroke?: "solid" | "dashed" | "dotted"
  /** Arrowhead at the target (default true). */
  arrow?: boolean
  /** Extra class on the edge, for theme rules (`.cv-edge--<kind>` is always added). */
  className?: string
}

export interface ResolvedNodeKind extends Required<Pick<NodeKind, "frame" | "width" | "height">> {
  name: string
  component?: ComponentType<NodeBodyProps>
  group: GroupOptions | null
  className?: string
}

export interface ResolvedEdgeKind {
  name: string
  stroke: "solid" | "dashed" | "dotted"
  arrow: boolean
  className?: string
}

export interface Registry {
  node(kind: string, def: NodeKind): Registry
  edge(kind: string, def: EdgeKind): Registry
  getNode(kind: string | undefined): ResolvedNodeKind
  getEdge(kind: string | undefined): ResolvedEdgeKind
}

export const DEFAULT_NODE_SIZE = { width: 200, height: 56 }
export const DEFAULT_GROUP_SIZE = { width: 320, height: 200 }
/** A collapsed group's box. */
export const COLLAPSED_SIZE = { width: 220, height: 64 }

/**
 * Each app registers its own node and edge kinds:
 *
 *     const registry = createRegistry()
 *       .node("job", { width: 200, height: 56 })
 *       .node("sweep", { group: { collapsible: true, collapsed: (n) => n > 12 } })
 *       .edge("afterok", { stroke: "solid" })
 *       .edge("afterany", { stroke: "dashed" })
 *
 * Unknown kinds fall back to "default".
 */
export function createRegistry(): Registry {
  const nodes = new Map<string, ResolvedNodeKind>()
  const edges = new Map<string, ResolvedEdgeKind>()

  const resolveNode = (name: string, def: NodeKind): ResolvedNodeKind => {
    const group = def.group ? (def.group === true ? {} : def.group) : null
    const base = group ? DEFAULT_GROUP_SIZE : DEFAULT_NODE_SIZE
    return {
      name,
      component: def.component,
      frame: def.frame ?? "default",
      width: def.width ?? base.width,
      height: def.height ?? base.height,
      group,
      className: def.className,
    }
  }

  const reg: Registry = {
    node(kind, def) {
      nodes.set(kind, resolveNode(kind, def))
      return reg
    },
    edge(kind, def) {
      edges.set(kind, { name: kind, stroke: def.stroke ?? "solid", arrow: def.arrow ?? true, className: def.className })
      return reg
    },
    getNode(kind) {
      return nodes.get(kind ?? "default") ?? nodes.get("default")!
    },
    getEdge(kind) {
      return edges.get(kind ?? "default") ?? edges.get("default")!
    },
  }
  reg.node("default", {})
  reg.edge("default", {})
  return reg
}
