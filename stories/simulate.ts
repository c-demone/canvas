import type { CanvasEdge, CanvasStore, Status } from "../src"

/**
 * A fake server-sent event stream: jobs start once their parents finish,
 * run a while, then complete (or now and then fail). Calls onEvent for each
 * change, like catena's `state` events. Returns a stop function.
 */
export function simulateRun(
  ids: string[],
  edges: CanvasEdge[],
  store: CanvasStore,
  opts: { tickMs?: number; perTick?: number; failRate?: number; onEvent?: (id: string, s: Status) => void } = {},
): () => void {
  const { tickMs = 100, perTick = 5, failRate = 0.04, onEvent } = opts
  const parents = new Map<string, string[]>()
  for (const e of edges) parents.set(e.target, [...(parents.get(e.target) ?? []), e.source])
  const state = new Map<string, Status>(ids.map((id) => [id, store.getState().status[id] ?? "pending"]))
  const emit = (id: string, s: Status) => {
    state.set(id, s)
    store.applyStatus({ id, status: s })
    onEvent?.(id, s)
  }
  const timer = setInterval(() => {
    let changed = 0
    for (const id of ids) {
      if (changed >= perTick) break
      const s = state.get(id)
      if (s === "running" && Math.random() < 0.25) {
        emit(id, Math.random() < failRate ? "failed" : "completed")
        changed++
      } else if (s === "pending") {
        const ps = parents.get(id) ?? []
        if (ps.some((p) => state.get(p) === "failed" || state.get(p) === "skipped")) { emit(id, "skipped"); changed++ }
        else if (ps.every((p) => state.get(p) === "completed") && Math.random() < 0.5) { emit(id, "running"); changed++ }
      }
    }
  }, tickMs)
  return () => clearInterval(timer)
}
