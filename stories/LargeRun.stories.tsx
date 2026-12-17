import type { Meta, StoryObj } from "@storybook/react-vite"
import { useEffect, useMemo, useRef, useState } from "react"
import { Canvas, createCanvasStore, type CanvasEdge, type CanvasNode } from "../src"
import { catenaRegistry } from "./adapters/catena"
import { simulateRun } from "./simulate"

/**
 * The performance check: a parameter sweep of 200 jobs (collapsed into one
 * box until expanded) among about 500 nodes, with a fake stream of roughly
 * 50 status updates a second. Pan and zoom should stay smooth; the frame
 * counter shows it.
 */
function bigRun(): { nodes: CanvasNode[]; edges: CanvasEdge[] } {
  const nodes: CanvasNode[] = [{ id: "prepare", kind: "job", label: "prepare" }]
  const edges: CanvasEdge[] = []
  nodes.push({ id: "sweep", kind: "sweep", label: "sweep · lr × depth", subtitle: "200 jobs" })
  for (let i = 0; i < 200; i++) {
    nodes.push({ id: `fit-${i}`, kind: "job", label: `fit-${i}`, parentId: "sweep" })
    edges.push({ id: `p->fit-${i}`, source: "prepare", target: `fit-${i}`, kind: "afterok" })
  }
  // Ten pipelines of 29 steps each after the sweep.
  for (let p = 0; p < 10; p++) {
    let prev = `fit-${p * 20}`
    for (let s = 0; s < 29; s++) {
      const id = `p${p}-s${s}`
      nodes.push({ id, kind: "job", label: id })
      edges.push({ id: `${prev}->${id}`, source: prev, target: id, kind: s % 7 === 3 ? "afterany" : "afterok" })
      prev = id
    }
  }
  return { nodes, edges }
}

function Fps() {
  const [fps, setFps] = useState(0)
  const frames = useRef(0)
  useEffect(() => {
    let raf = 0
    const loop = () => { frames.current++; raf = requestAnimationFrame(loop) }
    raf = requestAnimationFrame(loop)
    const t = setInterval(() => { setFps(frames.current); frames.current = 0 }, 1000)
    return () => { cancelAnimationFrame(raf); clearInterval(t) }
  }, [])
  return <div style={{ position: "absolute", top: 10, right: 10, zIndex: 5, font: "12px monospace", color: "#8a9aab" }}>{fps} fps</div>
}

function LargeRun({ scheme }: { scheme: "dark" | "light" }) {
  const g = useMemo(bigRun, [])
  const [store] = useState(() => createCanvasStore())
  useEffect(() => simulateRun(g.nodes.filter((n) => n.kind === "job").map((n) => n.id), g.edges, store, { tickMs: 100, perTick: 5 }), [g, store])
  return (
    <div style={{ position: "relative", height: "100%" }}>
      <Fps />
      <Canvas nodes={g.nodes} edges={g.edges} registry={catenaRegistry} store={store} theme="catena" colorScheme={scheme} />
    </div>
  )
}

const meta: Meta<typeof LargeRun> = {
  title: "catena/Large run (performance)",
  component: LargeRun,
  render: (_, { globals }) => <LargeRun scheme={globals.scheme ?? "dark"} />,
}
export default meta
export const FiveHundredNodes: StoryObj<typeof LargeRun> = {}
