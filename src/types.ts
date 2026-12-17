/**
 * The shapes an app hands to the canvas. Each app maps its own document
 * (Rubix's IR, catena's graph JSON) to these in an adapter; the canvas never
 * reads or writes an app's format.
 */

/** Live state of a node: a job in catena, a resource being deployed in Rubix. */
export type Status = "pending" | "running" | "completed" | "failed" | "cancelled" | "skipped"

export const STATUSES: readonly Status[] = ["pending", "running", "completed", "failed", "cancelled", "skipped"]

/**
 * Default glyphs. The colour never carries a status alone: the glyph always
 * goes with it. Themes can replace a glyph with `--cv-glyph-<status>`.
 */
export const STATUS_GLYPH: Readonly<Record<Status, string>> = {
  pending: "○",
  running: "◐",
  completed: "✓",
  failed: "×",
  cancelled: "⊘",
  skipped: "–",
}

export interface XY {
  x: number
  y: number
}

export interface Size {
  width: number
  height: number
}

export interface CanvasNode<D = Record<string, unknown>> {
  id: string
  /** A kind registered with the registry ("default" if left out). */
  kind?: string
  label: string
  subtitle?: string
  /** The group this node sits in. */
  parentId?: string
  /** Used with layout="manual"; ignored with layout="auto". */
  position?: XY
  /** Overrides the kind's size (for example a resized container). */
  size?: Size
  /** Starting status; later changes go through the store. */
  status?: Status
  /** Anything the app's own node components need. */
  data?: D
}

export interface CanvasEdge<D = Record<string, unknown>> {
  id: string
  source: string
  target: string
  /** A kind registered with the registry ("default" if left out). */
  kind?: string
  label?: string
  /** Tooltip naming the connection. */
  title?: string
  data?: D
}

/** The answer of canConnect and canDrop. A refusal carries the reason shown to the user. */
export type Verdict = { ok: true } | { ok: false; reason: string }

export type Direction = "left" | "right" | "up" | "down"
