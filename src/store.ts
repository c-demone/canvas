import { createStore, type StoreApi } from "zustand/vanilla"
import type { Status } from "./types"

/**
 * Live state kept apart from the graph's structure. A status change never
 * touches the node list, so nothing is laid out again and only the node
 * (and the edges into it) whose status changed re-render.
 */
export interface CanvasState {
  status: Readonly<Record<string, Status | undefined>>
  /** Groups the user collapsed or expanded; groups not listed use their kind's default. */
  collapsed: Readonly<Record<string, boolean>>
}

export interface StatusUpdate {
  id: string
  status: Status | undefined
}

export interface CanvasStore extends StoreApi<CanvasState> {
  /** Sets one node's status now. */
  setStatus(id: string, status: Status | undefined): void
  /**
   * Queues updates and applies them all once per animation frame: a burst
   * of server-sent events costs one render. Call `flush()` to apply now.
   */
  applyStatus(updates: StatusUpdate | StatusUpdate[]): void
  /** Replaces every status (a fresh snapshot of a run). */
  replaceStatus(status: Record<string, Status | undefined>): void
  /** Applies queued updates now. */
  flush(): void
  setCollapsed(id: string, collapsed: boolean): void
  toggleCollapsed(id: string, current: boolean): void
}

type Schedule = (fn: () => void) => void

const nextFrame: Schedule = (fn) => {
  if (typeof requestAnimationFrame === "function") requestAnimationFrame(() => fn())
  else setTimeout(fn, 16)
}

export function createCanvasStore(opts: { schedule?: Schedule } = {}): CanvasStore {
  const schedule = opts.schedule ?? nextFrame
  const api = createStore<CanvasState>(() => ({ status: {}, collapsed: {} }))
  let queue: StatusUpdate[] = []
  let scheduled = false

  const flush = () => {
    scheduled = false
    if (!queue.length) return
    const prev = api.getState().status
    let next: Record<string, Status | undefined> | null = null
    for (const u of queue) {
      if ((next ?? prev)[u.id] === u.status) continue
      next ??= { ...prev }
      next[u.id] = u.status
    }
    queue = []
    if (next) api.setState({ status: next })
  }

  return Object.assign(api, {
    setStatus(id: string, status: Status | undefined) {
      queue.push({ id, status })
      flush()
    },
    applyStatus(updates: StatusUpdate | StatusUpdate[]) {
      if (Array.isArray(updates)) queue.push(...updates)
      else queue.push(updates)
      if (!scheduled) {
        scheduled = true
        schedule(flush)
      }
    },
    replaceStatus(status: Record<string, Status | undefined>) {
      queue = []
      api.setState({ status: { ...status } })
    },
    flush,
    setCollapsed(id: string, collapsed: boolean) {
      const c = api.getState().collapsed
      if (c[id] !== collapsed) api.setState({ collapsed: { ...c, [id]: collapsed } })
    },
    toggleCollapsed(id: string, current: boolean) {
      api.setState({ collapsed: { ...api.getState().collapsed, [id]: !current } })
    },
  })
}
