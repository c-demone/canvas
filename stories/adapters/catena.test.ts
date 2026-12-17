import run from "../fixtures/catena-run.json"
import yaml from "../fixtures/catena-from-yaml.json"
import { visibleGraph } from "../../src"
import { catenaRegistry, catenaStatus, fromCatena, wouldCycle } from "./catena"

describe("catena reference adapter", () => {
  it("maps a run's graph with live states", () => {
    const g = fromCatena(run)
    expect(g.nodes).toHaveLength(11)
    expect(g.nodes.find((n) => n.id === "features")).toMatchObject({ status: "running", subtitle: "#81204" })
    expect(g.nodes.find((n) => n.id === "archive")!.status).toBe("skipped")
    expect(g.edges.find((e) => e.id === "clean.rates->features.rates")).toMatchObject({ kind: "data", label: "rates" })
    expect(visibleGraph(g.nodes, g.edges, catenaRegistry, {}).edges).toHaveLength(13)
  })
  it("maps graph/from-yaml output, which has no states", () => {
    const g = fromCatena(yaml)
    expect(g.nodes.map((n) => n.status)).toEqual([undefined, undefined, undefined])
    expect(g.nodes[1].subtitle).toBe("scripts/model.R")
  })
  it("maps every Slurm failure to failed", () => {
    for (const s of ["TIMEOUT", "OUT_OF_MEMORY", "NODE_FAIL", "PREEMPTED"]) expect(catenaStatus(s)).toBe("failed")
    expect(catenaStatus("COMPLETING")).toBe("running")
  })
  it("refuses cycles", () => {
    expect(wouldCycle(run.edges, "report", "fetch")).toBe(true)
    expect(wouldCycle(run.edges, "fetch", "archive")).toBe(false)
  })
})
