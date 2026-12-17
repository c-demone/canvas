import { visibleGraph } from "./groups"
import { createRegistry } from "./registry"
import type { CanvasEdge, CanvasNode } from "./types"

const registry = createRegistry()
  .node("job", {})
  .node("sweep", { group: { collapsible: true, collapsed: (n) => n > 2 } })
  .node("box", { group: true })

const nodes: CanvasNode[] = [
  { id: "prep", kind: "job", label: "prep" },
  { id: "sweep", kind: "sweep", label: "sweep" },
  { id: "s1", kind: "job", label: "s1", parentId: "sweep" },
  { id: "s2", kind: "job", label: "s2", parentId: "sweep" },
  { id: "s3", kind: "job", label: "s3", parentId: "sweep" },
  { id: "report", kind: "job", label: "report" },
]
const edges: CanvasEdge[] = [
  { id: "e1", source: "prep", target: "s1", kind: "afterok" },
  { id: "e2", source: "prep", target: "s2", kind: "afterok" },
  { id: "e3", source: "prep", target: "s3", kind: "afterok" },
  { id: "e4", source: "s1", target: "s2", kind: "afterany" },
  { id: "e5", source: "s3", target: "report", kind: "afterok" },
  { id: "e6", source: "prep", target: "report", kind: "data" },
]

describe("visibleGraph", () => {
  it("collapses a group by its kind's default and merges the edges into it", () => {
    const g = visibleGraph(nodes, edges, registry, {})
    expect(g.nodes.map((v) => v.node.id)).toEqual(["prep", "sweep", "report"])
    const sweep = g.nodes.find((v) => v.node.id === "sweep")!
    expect(sweep.collapsed).toBe(true)
    expect(sweep.members).toEqual(["s1", "s2", "s3"])
    const into = g.edges.find((e) => e.target === "sweep")!
    expect(into).toMatchObject({ source: "prep", count: 3, targets: ["s1", "s2", "s3"] })
    // The edge inside the group disappears; the one out of it goes from the group.
    expect(g.edges.find((e) => e.source === "sweep")).toMatchObject({ target: "report", count: 1 })
    expect(g.edges.find((e) => e.id === "e6")).toBeDefined()
    expect(g.owner.get("s2")).toBe("sweep")
  })

  it("shows the children of an expanded group, parents first", () => {
    const g = visibleGraph(nodes, edges, registry, { sweep: false })
    const ids = g.nodes.map((v) => v.node.id)
    expect(ids.indexOf("sweep")).toBeLessThan(ids.indexOf("s1"))
    expect(g.nodes.find((v) => v.node.id === "s1")!.parentId).toBe("sweep")
    expect(g.edges.map((e) => e.id)).toContain("e4")
  })

  it("never collapses a group that isn't collapsible", () => {
    const g = visibleGraph([{ id: "rg", kind: "box", label: "rg" }, { id: "vm", label: "vm", parentId: "rg" }], [], registry, { rg: true })
    expect(g.nodes.map((v) => v.node.id)).toEqual(["rg", "vm"])
  })

  it("puts nodes with a missing or non-group parent at the top level", () => {
    const g = visibleGraph([{ id: "a", label: "a", parentId: "nope" }, { id: "b", label: "b", parentId: "a" }], [], registry, {})
    expect(g.nodes.every((v) => v.parentId === undefined)).toBe(true)
  })
})
