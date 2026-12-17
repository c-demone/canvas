import { nearest } from "./keyboard"

const r = (x: number, y: number) => ({ x, y, w: 100, h: 40 })
// Two layers: a in the first; b, c, d in the second (b level with a).
const nodes = [
  { id: "b", rect: r(200, 0) },
  { id: "c", rect: r(200, 80) },
  { id: "d", rect: r(200, 160) },
]

describe("nearest", () => {
  it("goes to the closest row in the next layer", () => {
    expect(nearest(r(0, 70), nodes, "right")).toBe("c")
    expect(nearest(r(0, 0), nodes, "right")).toBe("b")
  })
  it("moves within a layer", () => {
    expect(nearest(r(200, 80), nodes.filter((n) => n.id !== "c"), "down")).toBe("d")
    expect(nearest(r(200, 80), nodes.filter((n) => n.id !== "c"), "up")).toBe("b")
  })
  it("returns nothing past the edge", () => {
    expect(nearest(r(200, 0), nodes.filter((n) => n.id !== "b"), "right")).toBeUndefined()
  })
})
