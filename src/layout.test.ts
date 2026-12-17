import { visibleGraph } from "./groups"
import { layoutGraph } from "./layout"
import { createRegistry } from "./registry"

const registry = createRegistry().node("group", { group: { collapsible: true } })

describe("layoutGraph", () => {
  it("lays a DAG out left to right, children relative to their group", async () => {
    const g = visibleGraph(
      [
        { id: "a", label: "a" },
        { id: "g", kind: "group", label: "g" },
        { id: "b", label: "b", parentId: "g" },
        { id: "c", label: "c", parentId: "g" },
        { id: "d", label: "d" },
      ],
      [
        { id: "1", source: "a", target: "b" },
        { id: "2", source: "a", target: "c" },
        { id: "3", source: "b", target: "d" },
        { id: "4", source: "c", target: "d" },
      ],
      registry, {},
    )
    const boxes = await layoutGraph(g)
    const a = boxes.get("a")!, gr = boxes.get("g")!, d = boxes.get("d")!, b = boxes.get("b")!
    expect(gr.x).toBeGreaterThan(a.x + a.width)
    expect(d.x).toBeGreaterThan(gr.x + gr.width)
    // b sits inside g: relative, below the header padding.
    expect(b.y).toBeGreaterThanOrEqual(52)
    expect(b.x + b.width).toBeLessThanOrEqual(gr.width)
    // Deterministic.
    const again = await layoutGraph(g)
    expect([...again.entries()]).toEqual([...boxes.entries()])
  })
})
