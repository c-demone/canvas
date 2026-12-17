import { createCanvasStore } from "./store"

describe("canvas store", () => {
  it("batches applyStatus into one state change per frame", () => {
    let frame: (() => void) | null = null
    const store = createCanvasStore({ schedule: (fn) => { frame = fn } })
    let changes = 0
    store.subscribe(() => changes++)
    store.applyStatus({ id: "a", status: "running" })
    store.applyStatus([{ id: "b", status: "pending" }, { id: "a", status: "completed" }])
    expect(changes).toBe(0)
    frame!()
    expect(changes).toBe(1)
    expect(store.getState().status).toEqual({ a: "completed", b: "pending" })
  })

  it("leaves the state alone when nothing changed", () => {
    const store = createCanvasStore({ schedule: (fn) => fn() })
    store.setStatus("a", "running")
    const before = store.getState().status
    store.applyStatus({ id: "a", status: "running" })
    expect(store.getState().status).toBe(before)
  })

  it("replaces every status and drops queued updates", () => {
    const store = createCanvasStore({ schedule: () => {} })
    store.applyStatus({ id: "x", status: "failed" })
    store.replaceStatus({ y: "completed" })
    store.flush()
    expect(store.getState().status).toEqual({ y: "completed" })
  })

  it("toggles groups", () => {
    const store = createCanvasStore()
    store.toggleCollapsed("g", true)
    expect(store.getState().collapsed.g).toBe(false)
    store.setCollapsed("g", true)
    expect(store.getState().collapsed.g).toBe(true)
  })
})
