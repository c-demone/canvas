/**
 * Reference adapter: catena's graph JSON (GET /api/v1/runs/{id}/graph and
 * the manifests/to-graph output) to canvas nodes and edges. catena-app owns
 * its real adapter; this copy keeps the stories honest and is tested against
 * the same fixtures.
 */
import { createRegistry, type CanvasEdge, type CanvasNode, type Status } from "../../src"

export interface CatenaGraph {
  nodes: { id: string; data?: { state?: string | null; jobid?: number | null; [k: string]: unknown }; position?: { x: number; y: number } }[]
  edges: { id: string; source: string; target: string; kind?: string; sourceHandle?: string; targetHandle?: string }[]
}

/** catena's job states (Slurm's) to the six canvas statuses, as in catena's terminal theme. */
const STATE: Record<string, Status> = {
  PENDING: "pending", CONFIGURING: "pending",
  RUNNING: "running", COMPLETING: "running",
  COMPLETED: "completed",
  FAILED: "failed", TIMEOUT: "failed", OUT_OF_MEMORY: "failed", NODE_FAIL: "failed",
  BOOT_FAIL: "failed", DEADLINE: "failed", PREEMPTED: "failed",
  CANCELLED: "cancelled",
  SKIPPED: "skipped",
}

export function catenaStatus(state: string | null | undefined): Status | undefined {
  if (!state) return undefined
  return STATE[state.toUpperCase()] ?? "pending"
}

export function fromCatena(g: CatenaGraph): { nodes: CanvasNode[]; edges: CanvasEdge[] } {
  return {
    nodes: g.nodes.map((n) => ({
      id: n.id,
      kind: "job",
      label: n.id,
      subtitle: n.data?.jobid ? `#${n.data.jobid}` : n.data?.state ? undefined : String(n.data?.job_script ?? ""),
      status: catenaStatus(n.data?.state),
      position: n.position,
      data: n.data,
    })),
    edges: g.edges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      kind: e.kind ?? "afterok",
      // A data edge names what it carries; dependency edges stay unlabelled.
      label: e.kind === "data" ? e.sourceHandle : undefined,
      title: `${e.target} ${e.kind === "data" ? `reads ${e.sourceHandle} from` : `runs ${e.kind ?? "afterok"}`} ${e.source}`,
    })),
  }
}

/** catena's kinds: afterok and data solid, the others dashed. */
export const catenaRegistry = createRegistry()
  .node("job", { width: 200, height: 56 })
  .node("sweep", { group: { collapsible: true, collapsed: (n) => n > 12 } })
  .edge("afterok", { stroke: "solid" })
  .edge("data", { stroke: "solid" })
  .edge("afterany", { stroke: "dashed" })
  .edge("afternotok", { stroke: "dashed" })
  .edge("after", { stroke: "dashed" })
  .edge("aftercorr", { stroke: "dashed" })
  .edge("singleton", { stroke: "dotted" })

/** Would a line from source to target close a cycle? (catena refuses those.) */
export function wouldCycle(edges: { source: string; target: string }[], source: string, target: string): boolean {
  const out = new Map<string, string[]>()
  for (const e of edges) out.set(e.source, [...(out.get(e.source) ?? []), e.target])
  const stack = [target]
  const seen = new Set<string>()
  while (stack.length) {
    const n = stack.pop()!
    if (n === source) return true
    if (seen.has(n)) continue
    seen.add(n)
    stack.push(...(out.get(n) ?? []))
  }
  return false
}
