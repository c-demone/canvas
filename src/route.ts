/**
 * Lines that go round boxes instead of through them. A left-to-right line between two
 * boxes is drawn as the usual curve when nothing is in its way. When a box sits on the
 * curve, the line leaves its start, runs along a lane above or below everything in the
 * way (whichever is the shorter detour) and drops into its end, with rounded corners,
 * like a hand-drawn diagram.
 */
import type { Rect } from "./floating"

export interface Pt { x: number; y: number }

/** Space kept between a line and the boxes it goes round. */
export const CLEARANCE = 14
/** How far a line runs straight out of a port before it turns. */
export const STUB = 18

/** The curve React Flow draws for a right-to-left line, near enough to test for collisions. */
function curvePoints(s: Pt, t: Pt, n = 28): Pt[] {
  const dx = Math.max(Math.abs(t.x - s.x) / 2, 25)
  const c1 = { x: s.x + dx, y: s.y }, c2 = { x: t.x - dx, y: t.y }
  const out: Pt[] = []
  for (let i = 1; i < n; i++) {
    const u = i / n, v = 1 - u
    out.push({
      x: v * v * v * s.x + 3 * v * v * u * c1.x + 3 * v * u * u * c2.x + u * u * u * t.x,
      y: v * v * v * s.y + 3 * v * v * u * c1.y + 3 * v * u * u * c2.y + u * u * u * t.y,
    })
  }
  return out
}

const inside = (p: Pt, r: Rect, pad: number) =>
  p.x > r.x - pad && p.x < r.x + r.w + pad && p.y > r.y - pad && p.y < r.y + r.h + pad

/** The boxes the plain curve from s to t would cross. */
export function blockers(s: Pt, t: Pt, obstacles: Rect[], pad = 4): Rect[] {
  const pts = curvePoints(s, t)
  return obstacles.filter((r) => pts.some((p) => inside(p, r, pad)))
}

/**
 * The points of a line from s (leaving rightwards) to t (entering from the left) that
 * keeps clear of `obstacles` (the two end boxes left out), or null when the plain curve
 * is already clear.
 */
export function routeAround(s: Pt, t: Pt, obstacles: Rect[]): Pt[] | null {
  if (!blockers(s, t, obstacles).length) return null
  const x1 = s.x + STUB, x2 = t.x - STUB
  const lo = Math.min(x1, x2) - CLEARANCE, hi = Math.max(x1, x2) + CLEARANCE
  // every box under the lane's horizontal run
  const band = obstacles.filter((r) => r.x < hi && r.x + r.w > lo)
  const clear = (y: number) => !band.some((r) => y > r.y - CLEARANCE && y < r.y + r.h + CLEARANCE)
  // walk up (or down) past each box in the band until the lane is clear
  const lane = (dir: -1 | 1): number => {
    let y = dir < 0 ? Math.min(s.y, t.y) : Math.max(s.y, t.y)
    for (let i = 0; i < band.length + 1 && !clear(y); i++) {
      const hit = band.filter((r) => y > r.y - CLEARANCE && y < r.y + r.h + CLEARANCE)
      y = dir < 0 ? Math.min(...hit.map((r) => r.y)) - CLEARANCE : Math.max(...hit.map((r) => r.y + r.h)) + CLEARANCE
    }
    return y
  }
  const up = lane(-1), down = lane(1)
  const cost = (y: number) => Math.abs(s.y - y) + Math.abs(t.y - y)
  const y = cost(up) <= cost(down) ? up : down
  return [s, { x: x1, y: s.y }, { x: x1, y }, { x: x2, y }, { x: x2, y: t.y }, t]
}

/** An SVG path through the points, each corner rounded (radius up to `r`). */
export function roundedPath(pts: Pt[], r = 10): string {
  const p = pts.filter((q, i) => i === 0 || q.x !== pts[i - 1].x || q.y !== pts[i - 1].y)
  let d = `M${p[0].x},${p[0].y}`
  for (let i = 1; i < p.length - 1; i++) {
    const a = p[i - 1], b = p[i], c = p[i + 1]
    const l1 = Math.hypot(b.x - a.x, b.y - a.y), l2 = Math.hypot(c.x - b.x, c.y - b.y)
    const k = Math.min(r, l1 / 2, l2 / 2)
    if (k < 0.5) { d += ` L${b.x},${b.y}`; continue }
    const p1 = { x: b.x - ((b.x - a.x) / l1) * k, y: b.y - ((b.y - a.y) / l1) * k }
    const p2 = { x: b.x + ((c.x - b.x) / l2) * k, y: b.y + ((c.y - b.y) / l2) * k }
    d += ` L${p1.x},${p1.y} Q${b.x},${b.y} ${p2.x},${p2.y}`
  }
  const last = p[p.length - 1]
  return d + ` L${last.x},${last.y}`
}

/** Where to put a routed line's label: the middle of its longest run. */
export function labelPoint(pts: Pt[]): Pt {
  let best = { len: -1, at: pts[0] }
  for (let i = 1; i < pts.length; i++) {
    const len = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y)
    if (len > best.len) best = { len, at: { x: (pts[i].x + pts[i - 1].x) / 2, y: (pts[i].y + pts[i - 1].y) / 2 } }
  }
  return best.at
}
