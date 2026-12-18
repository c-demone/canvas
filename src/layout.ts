import type { ELK, ElkNode, LayoutOptions } from "elkjs/lib/elk-api"
import type { VisibleGraph, VisibleNode } from "./groups"
import { COLLAPSED_SIZE } from "./registry"

export interface Box {
  x: number
  y: number
  width: number
  height: number
}

export interface LayoutConfig {
  /** "RIGHT" (default): a left-to-right DAG. */
  direction?: "RIGHT" | "DOWN" | "LEFT" | "UP"
  /** Gap between layers (columns in a left-to-right DAG). */
  layerGap?: number
  /** Gap between nodes in one layer. */
  nodeGap?: number
  /** Space inside a group around its children; the top leaves room for the header. */
  groupPadding?: { top: number; right: number; bottom: number; left: number }
  /** Extra ELK options, merged last. */
  elk?: LayoutOptions
  /**
   * Makes the ELK instance. Default: elkjs's bundled build on the main thread
   * (loaded only when a layout first runs). For big graphs pass one that runs
   * in a Web Worker:
   *
   *     import ELK from "elkjs/lib/elk-api"
   *     createElk: () => new ELK({ workerFactory: () => new Worker(new URL("elkjs/lib/elk-worker.min.js", import.meta.url)) })
   */
  createElk?: () => ELK | Promise<ELK>
}

let shared: Promise<ELK> | null = null
const defaultElk = (): Promise<ELK> =>
  (shared ??= import("elkjs/lib/elk.bundled.js").then((m) => {
    const Ctor = (m as unknown as { default: new () => ELK }).default
    return new Ctor()
  }))

/** Height of one port row, and the space above and below the rows. */
export const PORT_ROW = 22
export const PORT_PAD = 6

/** How many port rows a node has: its inputs and outputs side by side. */
export function portRows(v: VisibleNode): number {
  if (v.isGroup) return 0
  const p = v.node.ports
  return Math.max(p?.in?.length ?? 0, p?.out?.length ?? 0)
}

/** A node's own size before layout: its saved size, its kind's (taller by its port rows), or a collapsed group's. */
export function sizeOf(v: VisibleNode): { width: number; height: number } {
  if (v.isGroup && v.collapsed) return COLLAPSED_SIZE
  if (v.node.size) return v.node.size
  const rows = portRows(v)
  return { width: v.kind.width, height: v.kind.height + (rows ? rows * PORT_ROW + PORT_PAD * 2 : 0) }
}

/**
 * Lays out the visible graph with ELK's layered algorithm (left to right by
 * default). Groups are compound nodes sized around their children. Positions
 * are relative to the parent group, which is what React Flow expects.
 * Deterministic: the same graph gives the same picture.
 */
export async function layoutGraph(graph: VisibleGraph, config: LayoutConfig = {}): Promise<Map<string, Box>> {
  const pad = config.groupPadding ?? { top: 52, right: 24, bottom: 24, left: 24 }
  const elkNodes = new Map<string, ElkNode>()
  const root: ElkNode = {
    id: "__cv_root__",
    layoutOptions: {
      "elk.algorithm": "layered",
      "elk.direction": config.direction ?? "RIGHT",
      "elk.hierarchyHandling": "INCLUDE_CHILDREN",
      "elk.layered.spacing.nodeNodeBetweenLayers": String(config.layerGap ?? 64),
      "elk.spacing.nodeNode": String(config.nodeGap ?? 28),
      "elk.layered.nodePlacement.strategy": "BRANDES_KOEPF",
      "elk.layered.considerModelOrder.strategy": "NODES_AND_EDGES",
      ...config.elk,
    },
    children: [],
    edges: [],
  }

  const hasChildren = new Set(graph.nodes.filter((v) => v.parentId).map((v) => v.parentId!))
  for (const v of graph.nodes) {
    const expandedWithKids = v.isGroup && !v.collapsed && hasChildren.has(v.node.id)
    const e: ElkNode = expandedWithKids
      ? {
          id: v.node.id,
          children: [],
          layoutOptions: { "elk.padding": `[top=${pad.top},left=${pad.left},bottom=${pad.bottom},right=${pad.right}]` },
        }
      : { id: v.node.id, ...sizeOf(v) }
    elkNodes.set(v.node.id, e)
    const parent = v.parentId ? elkNodes.get(v.parentId) : root
    ;(parent ?? root).children!.push(e)
  }
  for (const e of graph.edges) root.edges!.push({ id: e.id, sources: [e.source], targets: [e.target] })

  const elk = await (config.createElk ?? defaultElk)()
  const done = await elk.layout(root)

  const out = new Map<string, Box>()
  const walk = (n: ElkNode) => {
    for (const c of n.children ?? []) {
      out.set(c.id, { x: c.x ?? 0, y: c.y ?? 0, width: c.width ?? 0, height: c.height ?? 0 })
      walk(c)
    }
  }
  walk(done)
  return out
}

/** A key that changes only when the drawn structure does (not when a status changes). */
export function structureKey(graph: VisibleGraph): string {
  const n = graph.nodes.map((v) => {
    const s = sizeOf(v)
    return `${v.node.id}<${v.parentId ?? ""}${v.collapsed ? "+" : ""}${s.width}x${s.height}`
  })
  const e = graph.edges.map((x) => `${x.source}>${x.target}`)
  return `${n.join("|")}#${e.join("|")}`
}
