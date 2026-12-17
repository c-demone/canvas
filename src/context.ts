import { createContext, useContext } from "react"
import { useStore } from "zustand"
import { useShallow } from "zustand/react/shallow"
import type { Registry } from "./registry"
import type { CanvasStore } from "./store"
import { STATUSES, type Status } from "./types"

export interface CanvasContextValue {
  store: CanvasStore
  registry: Registry
  mode: "view" | "edit"
  onOpen?: (id: string) => void
}

export const CanvasContext = createContext<CanvasContextValue | null>(null)

export function useCanvas(): CanvasContextValue {
  const c = useContext(CanvasContext)
  if (!c) throw new Error("@c-demone/canvas: this hook must be used inside <Canvas>")
  return c
}

/** A node's live status. Re-renders only when that node's status changes. */
export function useStatus(id: string): Status | undefined {
  const { store } = useCanvas()
  return useStore(store, (s) => s.status[id])
}

export type StatusCounts = Record<Status, number>

export function countStatus(ids: readonly string[], status: Readonly<Record<string, Status | undefined>>): StatusCounts {
  const out = { pending: 0, running: 0, completed: 0, failed: 0, cancelled: 0, skipped: 0 }
  for (const id of ids) {
    const s = status[id]
    if (s) out[s]++
  }
  return out
}

/** Counts per status over some nodes (a group's members). */
export function useStatusCounts(ids: readonly string[]): StatusCounts {
  const { store } = useCanvas()
  return useStore(store, useShallow((s) => countStatus(ids, s.status)))
}

/**
 * One status standing for many (a collapsed group): failed if any failed,
 * then running, pending, cancelled, skipped; completed only when all are.
 */
export function rollUp(c: StatusCounts): Status | undefined {
  const order: Status[] = ["failed", "running", "pending", "cancelled", "skipped"]
  for (const s of order) if (c[s]) return s
  return c.completed ? "completed" : undefined
}

export { STATUSES }
