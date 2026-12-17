import type { Direction } from "./types"

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

/**
 * The node to move to from `from` when an arrow key is pressed: the nearest
 * one in that direction, preferring ones lined up with it. In a left-to-right
 * DAG, → goes to the next layer (the closest row in it) and ↓ to the next
 * node in the same layer, as in catena's terminal monitor.
 */
export function nearest(from: Rect, candidates: { id: string; rect: Rect }[], dir: Direction): string | undefined {
  const cx = from.x + from.w / 2
  const cy = from.y + from.h / 2
  let best: { id: string; score: number } | undefined
  for (const c of candidates) {
    const x = c.rect.x + c.rect.w / 2
    const y = c.rect.y + c.rect.h / 2
    const dx = x - cx
    const dy = y - cy
    const along = dir === "right" ? dx : dir === "left" ? -dx : dir === "down" ? dy : -dy
    const across = dir === "right" || dir === "left" ? Math.abs(dy) : Math.abs(dx)
    if (along <= 1) continue
    // Lined-up nodes win over closer ones off to the side.
    const score = along + across * 2
    if (!best || score < best.score) best = { id: c.id, score }
  }
  return best?.id
}

export const ARROWS: Record<string, Direction> = {
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowUp: "up",
  ArrowDown: "down",
}
