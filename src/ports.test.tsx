import { render, screen } from "@testing-library/react"
import { Canvas } from "./Canvas"
import { visibleGraph } from "./groups"
import { PORT_PAD, PORT_ROW, sizeOf } from "./layout"
import { portColor } from "./ports"
import { createRegistry } from "./registry"
import type { CanvasEdge, CanvasNode } from "./types"

beforeAll(() => {
  globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver
  ;(globalThis as unknown as { DOMMatrixReadOnly: unknown }).DOMMatrixReadOnly = class { m22 = 1; constructor() {} }
})

const registry = createRegistry()
  .node("job", { width: 170, height: 48 })
  .node("sweep", { group: { collapsible: true, collapsed: true } })
  .edge("data", { arrow: false })

const nodes: CanvasNode[] = [
  { id: "clean", kind: "job", label: "clean", position: { x: 0, y: 0 }, ports: { out: [{ id: "rates", kind: "table" }, { id: "log", kind: "files" }] } },
  { id: "train", kind: "job", label: "train", position: { x: 260, y: 0 }, ports: { in: [{ id: "rates", kind: "table" }, { id: "extra", kind: "files" }], out: [{ id: "model", kind: "files" }] } },
  { id: "plain", kind: "job", label: "plain", position: { x: 520, y: 0 } },
]
const edges: CanvasEdge[] = [
  { id: "d1", source: "clean", target: "train", kind: "data", sourcePort: "rates", targetPort: "rates" },
  { id: "d2", source: "clean", target: "train", kind: "data", sourcePort: "log", targetPort: "extra" },
  { id: "w1", source: "train", target: "plain", kind: "afterok" },
]

describe("ports", () => {
  it("make a node taller by one row per input/output pair", () => {
    const g = visibleGraph(nodes, edges, registry, {})
    const train = g.nodes.find((v) => v.node.id === "train")!
    const plain = g.nodes.find((v) => v.node.id === "plain")!
    expect(sizeOf(train)).toEqual({ width: 170, height: 48 + 2 * PORT_ROW + 2 * PORT_PAD })
    expect(sizeOf(plain)).toEqual({ width: 170, height: 48 })
  })

  it("keep two port lines between the same nodes apart", () => {
    const g = visibleGraph(nodes, edges, registry, {})
    const data = g.edges.filter((e) => e.kind === "data")
    expect(data.map((e) => [e.sourcePort, e.targetPort])).toEqual([["rates", "rates"], ["log", "extra"]])
  })

  it("merge into a collapsed group like any line, without ports", () => {
    const grouped: CanvasNode[] = [
      { id: "g", kind: "sweep", label: "g" },
      { ...nodes[1], parentId: "g" },
      nodes[0],
    ]
    const g = visibleGraph(grouped, edges.slice(0, 2), registry, {})
    expect(g.edges).toHaveLength(1)
    expect(g.edges[0]).toMatchObject({ source: "clean", target: "g", count: 2 })
    expect(g.edges[0].sourcePort).toBeUndefined()
  })

  it("draw a dot per port, hollow in, filled out, in the kind's colour", async () => {
    const { container } = render(<div style={{ width: 900, height: 400 }}>
      <Canvas nodes={nodes} edges={edges} registry={registry} layout="manual" mode="edit" />
    </div>)
    await screen.findByText("clean")
    expect(container.querySelectorAll('[data-id="train"] .cv-port--in')).toHaveLength(2)
    expect(container.querySelectorAll('[data-id="train"] .cv-port--out')).toHaveLength(1)
    const rates = container.querySelector<HTMLElement>('[data-id="clean"] .cv-port--out[data-handleid="out:rates"]')!
    expect(rates.style.getPropertyValue("--cv-port-color")).toBe(portColor("table"))
    expect(container.querySelector('[data-id="train"]')!.textContent).toContain("extra")
    expect(container.querySelector('[data-id="plain"] .cv-port')).toBeNull()
  })

  it("names colours from the kind, safely", () => {
    expect(portColor("table")).toBe("var(--cv-port-table, var(--cv-port))")
    expect(portColor("Weird kind!")).toBe("var(--cv-port-weirdkind, var(--cv-port))")
    expect(portColor(undefined)).toBe("var(--cv-port)")
  })
})
