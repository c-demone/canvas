/**
 * Floating connections (from Rubix): a line leaves a box from the side that
 * faces the other end, and meets the other box on the side facing back, so
 * lines don't loop round boxes to reach a fixed handle.
 */

export type Rect = { x: number; y: number; w: number; h: number }
export type Side = "top" | "right" | "bottom" | "left"
export type End = { x: number; y: number; side: Side }

/** Where the line from a's centre to b's centre crosses a's border, and on which side. */
export function borderPoint(a: Rect, b: Rect): End {
  const ax = a.x + a.w / 2, ay = a.y + a.h / 2
  const bx = b.x + b.w / 2, by = b.y + b.h / 2
  const dx = bx - ax, dy = by - ay
  if (dx === 0 && dy === 0) return { x: a.x + a.w, y: ay, side: "right" }
  const sx = dx === 0 ? Infinity : a.w / 2 / Math.abs(dx)
  const sy = dy === 0 ? Infinity : a.h / 2 / Math.abs(dy)
  if (sx <= sy) return { x: ax + dx * sx, y: ay + dy * sx, side: dx > 0 ? "right" : "left" }
  return { x: ax + dx * sy, y: ay + dy * sy, side: dy > 0 ? "bottom" : "top" }
}

/**
 * The two ends of a line between a and b. When one box sits inside the other
 * (a VM's line to its own subnet), the line goes straight up from the inner
 * box's top to the outer box's top edge.
 */
export function floatingEnds(a: Rect, b: Rect): { s: End; t: End } {
  if (contains(b, a)) return { s: { x: a.x + a.w / 2, y: a.y, side: "top" }, t: { x: a.x + a.w / 2, y: b.y, side: "top" } }
  if (contains(a, b)) return { s: { x: b.x + b.w / 2, y: a.y, side: "top" }, t: { x: b.x + b.w / 2, y: b.y, side: "top" } }
  return { s: borderPoint(a, b), t: borderPoint(b, a) }
}

/**
 * Left-to-right DAG ends: out of the source's right side, into the target's
 * left side, when the target is to the right; otherwise floating.
 */
export function flowEnds(a: Rect, b: Rect): { s: End; t: End } {
  if (b.x >= a.x + a.w) {
    return { s: { x: a.x + a.w, y: a.y + a.h / 2, side: "right" }, t: { x: b.x, y: b.y + b.h / 2, side: "left" } }
  }
  return floatingEnds(a, b)
}

function contains(outer: Rect, inner: Rect): boolean {
  return inner.x >= outer.x && inner.y >= outer.y && inner.x + inner.w <= outer.x + outer.w && inner.y + inner.h <= outer.y + outer.h
}

/** An arrowhead at `end`, pointing into the box. */
export function arrowPath(end: End, size = 7): string {
  const { x, y } = end
  const h = size / 2
  switch (end.side) {
    case "left": return `M${x - size},${y - h} L${x},${y} L${x - size},${y + h} Z`
    case "right": return `M${x + size},${y - h} L${x},${y} L${x + size},${y + h} Z`
    case "top": return `M${x - h},${y - size} L${x},${y} L${x + h},${y - size} Z`
    case "bottom": return `M${x - h},${y + size} L${x},${y} L${x + h},${y + size} Z`
  }
}
