import { act, fireEvent, render, screen } from "@testing-library/react"
import { Canvas } from "./Canvas"
import { createRegistry, type NodeBodyProps } from "./registry"
import { createCanvasStore } from "./store"
import type { CanvasNode } from "./types"

// React Flow measures nodes; jsdom has no layout engine.
beforeAll(() => {
  globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver
  ;(globalThis as unknown as { DOMMatrixReadOnly: unknown }).DOMMatrixReadOnly = class { m22 = 1; constructor() {} }
})

const renders: Record<string, number> = {}
function Body({ node, status }: NodeBodyProps) {
  renders[node.id] = (renders[node.id] ?? 0) + 1
  return <span data-testid={`body-${node.id}`}>{node.label}:{status ?? "none"}</span>
}
const registry = createRegistry().node("job", { component: Body })
const nodes: CanvasNode[] = Array.from({ length: 50 }, (_, i) => ({
  id: `j${i}`, kind: "job", label: `job ${i}`, position: { x: (i % 10) * 220, y: Math.floor(i / 10) * 80 }, status: "pending",
}))

describe("<Canvas>", () => {
  it("renders the nodes and re-renders only the one whose status changed", async () => {
    const store = createCanvasStore({ schedule: (fn) => fn() })
    const onOpen = vi.fn()
    render(<div style={{ width: 800, height: 600 }}><Canvas nodes={nodes} edges={[]} registry={registry} store={store} layout="manual" onOpen={onOpen} /></div>)
    expect((await screen.findByTestId("body-j3")).textContent).toBe("job 3:pending")
    const before = { ...renders }
    act(() => store.setStatus("j3", "running"))
    expect(screen.getByTestId("body-j3").textContent).toBe("job 3:running")
    expect(renders.j3).toBe(before.j3 + 1)
    expect(renders.j4).toBe(before.j4)
    expect(document.querySelector('[data-id="j3"] .cv-status--running')).not.toBeNull()
  })

  it("selects with the arrow keys and opens with Enter in view mode", async () => {
    const onOpen = vi.fn()
    const { container } = render(<div style={{ width: 800, height: 600 }}><Canvas nodes={nodes} edges={[]} registry={registry} layout="manual" onOpen={onOpen} /></div>)
    await screen.findByTestId("body-j0")
    const root = container.querySelector(".cv-root")!
    fireEvent.keyDown(root, { key: "ArrowRight" })
    fireEvent.keyDown(root, { key: "Enter" })
    expect(onOpen).toHaveBeenCalledTimes(1)
    expect(container.querySelector('[data-id="j0"].selected, [data-id="j0"] .is-selected')).not.toBeNull()
  })
})
