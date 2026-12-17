import type { Meta, StoryObj } from "@storybook/react-vite"
import { useEffect, useMemo, useState } from "react"
import { useStore } from "zustand"
import { Canvas, CanvasShell, createCanvasStore, StatusMark, type CanvasStore } from "../src"
import { catenaRegistry, fromCatena } from "./adapters/catena"
import run from "./fixtures/catena-run.json"
import fromYaml from "./fixtures/catena-from-yaml.json"
import { simulateRun } from "./simulate"

/** The job's state, live from the store. */
function JobState({ store, id }: { store: CanvasStore; id: string }) {
  const s = useStore(store, (x) => x.status[id])
  return <><StatusMark status={s} />{s ?? "—"}</>
}

/**
 * catena-app's first milestone: a read-only run monitor. The DAG with live
 * states (the adapter maps GET /runs/{id}/graph), job details in the right
 * panel, the run log in the bottom dock. Arrow keys move between jobs, Enter
 * opens one. A fake event stream moves the run along.
 */
function Monitor({ scheme, live }: { scheme: "dark" | "light"; live: boolean }) {
  const graph = useMemo(() => fromCatena(run), [])
  const [store] = useState(() => createCanvasStore())
  const [selected, setSelected] = useState<string[]>([])
  const [log, setLog] = useState<string[]>(["run 2026-12-16-a started"])
  useEffect(() => {
    if (!live) return
    return simulateRun(graph.nodes.map((n) => n.id), graph.edges, store, {
      tickMs: 900, perTick: 1, failRate: 0,
      onEvent: (id, s) => setLog((l) => [...l.slice(-200), `${new Date().toLocaleTimeString()}  ${id} → ${s}`]),
    })
  }, [live, graph, store])
  const job = run.nodes.find((n) => n.id === selected[0])
  return (
    <CanvasShell theme="catena" colorScheme={scheme}
      panels={job ? [{ id: "job", title: "Job details", closable: true, content: (
        <dl style={{ padding: 14, margin: 0, display: "grid", gridTemplateColumns: "auto 1fr", gap: "6px 14px", fontSize: 12 }}>
          <dt>job</dt><dd style={{ margin: 0 }}><b>{job.id}</b></dd>
          <dt>state</dt><dd style={{ margin: 0, display: "flex", gap: 6, alignItems: "center" }}><JobState store={store} id={job.id} /></dd>
          <dt>job id</dt><dd style={{ margin: 0 }}>{job.data.jobid ?? "—"}</dd>
          <dt>exit code</dt><dd style={{ margin: 0 }}>{job.data.exit_code ?? "—"}</dd>
          <dt>reason</dt><dd style={{ margin: 0 }}>{job.data.reason ?? "—"}</dd>
        </dl>
      ) }] : []}
      onPanelClose={() => setSelected([])}
      dock={{ title: "Run log", content: <pre style={{ margin: 0, padding: "6px 12px", font: "11px var(--cv-mono)", color: "var(--cv-text-dim)" }}>{log.join("\n")}</pre> }}>
      <Canvas nodes={graph.nodes} edges={graph.edges} registry={catenaRegistry} store={store}
        theme="catena" colorScheme={scheme} mode="view" layout="auto"
        selected={selected} onSelectionChange={setSelected} onOpen={(id) => setSelected([id])} />
    </CanvasShell>
  )
}

const meta: Meta<typeof Monitor> = {
  title: "catena/Run monitor",
  component: Monitor,
  args: { live: true },
  render: (args, { globals }) => <Monitor {...args} scheme={globals.scheme ?? "dark"} />,
}
export default meta
export const Live: StoryObj<typeof Monitor> = {}
export const Snapshot: StoryObj<typeof Monitor> = { args: { live: false } }

/** graph/from-yaml output: the pipeline before it runs, no states. */
export const FromYaml: StoryObj = {
  render: (_, { globals }) => {
    const g = fromCatena(fromYaml)
    return <Canvas nodes={g.nodes} edges={g.edges} registry={catenaRegistry} theme="catena" colorScheme={globals.scheme ?? "dark"} />
  },
}
