import { blockers, CLEARANCE, labelPoint, roundedPath, routeAround } from "./route"

const box = (x: number, y: number, w = 170, h = 80) => ({ x, y, w, h })

describe("routing round boxes", () => {
  it("keeps the plain curve when nothing is in the way", () => {
    expect(routeAround({ x: 200, y: 60 }, { x: 260, y: 60 }, [box(500, 0)])).toBeNull()
  })

  it("goes under a box that sits on the line, by the shorter way", () => {
    // clean.rates (440, 62) → evaluate.rates (750, 86), with train in between at 510..680
    const train = box(510, 20, 170, 110)
    expect(blockers({ x: 440, y: 62 }, { x: 750, y: 86 }, [train])).toHaveLength(1)
    const pts = routeAround({ x: 440, y: 62 }, { x: 750, y: 86 }, [train])!
    const lane = pts[2].y
    expect(pts[2].y).toBe(pts[3].y)
    expect(lane === train.y - CLEARANCE || lane === train.y + train.h + CLEARANCE).toBe(true)
    // the lane is clear of the box
    expect(lane < train.y || lane > train.y + train.h).toBe(true)
  })

  it("steps past a stack of boxes until the lane is clear", () => {
    const a = box(300, 0, 100, 60), b = box(300, 50, 100, 60), c = box(300, 100, 100, 60)
    const pts = routeAround({ x: 100, y: 80 }, { x: 600, y: 80 }, [a, b, c])!
    const y = pts[2].y
    for (const r of [a, b, c]) expect(y < r.y || y > r.y + r.h).toBe(true)
  })

  it("rounds corners and labels the longest run", () => {
    const pts = [{ x: 0, y: 0 }, { x: 20, y: 0 }, { x: 20, y: 100 }, { x: 300, y: 100 }, { x: 300, y: 40 }, { x: 320, y: 40 }]
    const d = roundedPath(pts)
    expect(d.startsWith("M0,0")).toBe(true)
    expect(d).toContain("Q20,0")
    expect(d.endsWith("L320,40")).toBe(true)
    expect(labelPoint(pts)).toEqual({ x: 160, y: 100 })
  })
})
