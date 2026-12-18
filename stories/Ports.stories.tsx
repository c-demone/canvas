import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { Canvas, createRegistry, type CanvasEdge, type CanvasNode } from "../src"

const registry = createRegistry()
  .node("job", { width: 180, height: 48 })
  .edge("afterok", { stroke: "solid" })
  .edge("afterany", { stroke: "dashed" })
  .edge("data", { stroke: "solid", arrow: false })

const start: { nodes: CanvasNode[]; edges: CanvasEdge[] } = {
  nodes: [
    { id: "fetch", kind: "job", label: "fetch", subtitle: "prepare/fetch.sh", ports: { out: [{ id: "raw", kind: "files" }] } },
    { id: "clean", kind: "job", label: "clean", subtitle: "prepare/clean.R", ports: { in: [{ id: "raw", kind: "files" }], out: [{ id: "rates", kind: "table" }] } },
    { id: "train", kind: "job", label: "train", subtitle: "train/train.py", ports: { in: [{ id: "rates", kind: "table" }], out: [{ id: "model", kind: "files" }, { id: "metrics", kind: "table" }] } },
    { id: "evaluate", kind: "job", label: "evaluate", subtitle: "eval/score.py", ports: { in: [{ id: "model", kind: "files" }, { id: "rates", kind: "table" }], out: [{ id: "scores", kind: "table" }] } },
    { id: "report", kind: "job", label: "report", subtitle: "eval/report.py" },
  ],
  edges: [
    { id: "a", source: "fetch", target: "clean", kind: "data", sourcePort: "raw", targetPort: "raw" },
    { id: "b", source: "clean", target: "train", kind: "data", sourcePort: "rates", targetPort: "rates" },
    { id: "c", source: "train", target: "evaluate", kind: "data", sourcePort: "model", targetPort: "model" },
    { id: "d", source: "clean", target: "evaluate", kind: "data", sourcePort: "rates", targetPort: "rates" },
    { id: "e", source: "evaluate", target: "report", kind: "afterany", label: "afterany" },
  ],
}

/**
 * catena's pipeline editor: data comes in on the left (hollow dots) and goes out on the
 * right (filled), coloured by kind. Drag from an output onto an input, or onto a box to
 * make a new input there.
 */
function Editor({ scheme }: { scheme: "dark" | "light" }) {
  const [g, setG] = useState(start)
  const [note, setNote] = useState("")
  return (
    <div style={{ height: "100vh" }}>
      <Canvas nodes={g.nodes} edges={g.edges} registry={registry} theme="catena" colorScheme={scheme} mode="edit"
        canConnectPorts={(s, _p, t) => s === t ? { ok: false, reason: "A job can't read its own output" } : { ok: true }}
        onConnectPorts={(s, p, t, into) => {
          const name = into ?? p
          setNote(`${t} reads ${s}.${p} as ${name}`)
          setG((x) => ({
            nodes: x.nodes.map((n) => n.id !== t || n.ports?.in?.some((q) => q.id === name) ? n
              : { ...n, ports: { ...n.ports, in: [...(n.ports?.in ?? []), { id: name, kind: x.nodes.find((m) => m.id === s)?.ports?.out?.find((q) => q.id === p)?.kind }] } }),
            edges: [...x.edges, { id: `${s}.${p}->${t}.${name}`, source: s, target: t, kind: "data", sourcePort: p, targetPort: name }],
          }))
        }}>
        {note && <div style={{ position: "absolute", left: 12, top: 12, zIndex: 5, font: "12px var(--cv-font)", color: "var(--cv-text)" }}>{note}</div>}
      </Canvas>
    </div>
  )
}

const meta: Meta<typeof Editor> = { title: "catena/Ports", component: Editor }
export default meta
export const Dark: StoryObj<typeof Editor> = { args: { scheme: "dark" } }
export const Light: StoryObj<typeof Editor> = { args: { scheme: "light" } }
