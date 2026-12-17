import type { Meta, StoryObj } from "@storybook/react-vite"
import { useMemo, useState } from "react"
import { Canvas, CanvasShell, createCanvasStore, type CanvasEdge, type Status } from "../src"
import { canDropIn, fromRubix, rubixRegistry, type Rbx } from "./adapters/rubix"
import sample from "./fixtures/rubix-sample.rbx.json"

/**
 * Rubix's side: containers (resource group, VNet, subnets) as groups, hand
 * placed boxes (layout="manual"), editing with drop and connect rules, and
 * deploy states through the same status rendering catena uses.
 */
function Diagram({ scheme, mode }: { scheme: "dark" | "light"; mode: "view" | "edit" }) {
  const [doc, setDoc] = useState<Rbx>(sample as Rbx)
  const graph = useMemo(() => fromRubix(doc), [doc])
  const [extra, setExtra] = useState<CanvasEdge[]>([])
  const [store] = useState(() => createCanvasStore())
  const deploy = () => {
    const ids = doc.resources.map((r) => r.id)
    ids.forEach((id) => store.setStatus(id, "pending"))
    ids.forEach((id, i) => {
      setTimeout(() => store.applyStatus({ id, status: "running" }), 400 + i * 350)
      setTimeout(() => store.applyStatus({ id, status: (id === "pg" ? "failed" : "completed") as Status }), 1400 + i * 350)
    })
  }
  return (
    <CanvasShell theme="rubix" colorScheme={scheme}
      panels={[{ id: "inspector", title: "Inspector", closable: false, content: <p style={{ padding: 14, fontSize: 12 }}>Select a box; drag VMs between subnets (a VM dropped outside a subnet snaps back with the reason).</p> }]}
      dock={{ title: "Deploy", content: <div style={{ padding: 10 }}><button onClick={deploy}>Simulate deploy</button></div>, open: true }}>
      <Canvas nodes={graph.nodes} edges={[...graph.edges, ...extra]} registry={rubixRegistry} store={store}
        theme="rubix" colorScheme={scheme} mode={mode} layout="manual"
        canDrop={(id, group) => canDropIn(doc, id, group)}
        onReparent={(id, group, position) => setDoc((d) => ({ ...d, resources: d.resources.map((r) => r.id === id ? { ...r, container_id: group ?? undefined, canvas: { ...r.canvas, ...position } } : r) }))}
        onLayoutChange={(changes) => setDoc((d) => ({ ...d, resources: d.resources.map((r) => {
          const c = changes.find((x) => x.id === r.id)
          return c ? { ...r, canvas: { ...r.canvas, ...c.position, ...(c.size ? { width: c.size.width, height: c.size.height } : {}) } } : r
        }) }))}
        canConnect={(s, t) => s === t ? { ok: false, reason: "A box can't connect to itself" } : { ok: true }}
        onConnect={(s, t) => setExtra((e) => [...e, { id: `new-${e.length}`, source: s, target: t, kind: "traffic" }])} />
    </CanvasShell>
  )
}

const meta: Meta<typeof Diagram> = {
  title: "rubix/Diagram",
  component: Diagram,
  args: { mode: "edit" },
  argTypes: { mode: { control: "inline-radio", options: ["view", "edit"] } },
  render: (args, { globals }) => <Diagram {...args} scheme={globals.scheme ?? "dark"} />,
}
export default meta
export const Edit: StoryObj<typeof Diagram> = {}
export const View: StoryObj<typeof Diagram> = { args: { mode: "view" } }

/** An imported diagram with no positions, laid out automatically. */
export const ImportedAutoLayout: StoryObj = {
  render: (_, { globals }) => {
    const g = fromRubix(sample as Rbx)
    const nodes = g.nodes.map(({ position: _p, size: _s, ...n }) => n)
    return <Canvas nodes={nodes} edges={g.edges} registry={rubixRegistry} theme="rubix" colorScheme={globals.scheme ?? "dark"} />
  },
}
