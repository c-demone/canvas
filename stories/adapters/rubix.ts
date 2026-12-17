/**
 * Reference adapter: a Rubix .rbx (its IR) to canvas nodes and edges. Rubix
 * owns its real adapter; this one keeps the Rubix stories honest.
 */
import { createRegistry, type CanvasEdge, type CanvasNode, type Verdict } from "../../src"

export interface Rbx {
  resources: { id: string; type: string; name: string; container_id?: string; properties?: Record<string, unknown>; canvas: { x: number; y: number; width?: number; height?: number } }[]
  edges: { id: string; source: string; target: string; relationship: string; port?: string }[]
}

export const CONTAINERS: Record<string, string> = {
  "management.resource_group": "resource-group",
  "network.vpc": "vnet",
  "network.subnet": "subnet",
}

/** Connection kinds as Rubix colours them (lib/lines.ts): traffic, identity, security, structure. */
const LINE: Record<string, string> = {
  connects_to: "traffic", reads_from: "traffic", writes_to: "traffic",
  reads_secrets_from: "identity", protected_by: "security", egress_via: "structure",
}

export function fromRubix(d: Rbx): { nodes: CanvasNode[]; edges: CanvasEdge[] } {
  return {
    nodes: d.resources.map((r) => ({
      id: r.id,
      kind: CONTAINERS[r.type] ?? "resource",
      label: r.name,
      subtitle: String(r.properties?.size ?? r.properties?.sku ?? r.properties?.cidr ?? r.properties?.address_space ?? r.type.split(".")[1].replace(/_/g, " ")),
      parentId: r.container_id,
      position: { x: r.canvas.x, y: r.canvas.y },
      size: r.canvas.width && r.canvas.height ? { width: r.canvas.width, height: r.canvas.height } : undefined,
      data: { type: r.type },
    })),
    edges: d.edges.map((e) => ({
      id: e.id, source: e.source, target: e.target, kind: LINE[e.relationship] ?? "structure",
      label: e.port, title: `${e.source} ${e.relationship.replace(/_/g, " ")} ${e.target}${e.port ? ` (${e.port})` : ""}`,
    })),
  }
}

export const rubixRegistry = createRegistry()
  .node("resource", { width: 220, height: 64 })
  .node("resource-group", { group: true, className: "rx-rg" })
  .node("vnet", { group: true, className: "rx-vnet" })
  .node("subnet", { group: true, className: "rx-subnet" })
  .edge("traffic", { stroke: "solid", className: "rx-traffic" })
  .edge("identity", { stroke: "dashed", className: "rx-identity" })
  .edge("security", { stroke: "solid", className: "rx-security" })
  .edge("structure", { stroke: "dotted", className: "rx-structure" })

/** Where each kind may sit, as Rubix's schema says (trimmed). */
const PARENTS: Record<string, string[]> = {
  "management.resource_group": [],
  "network.vpc": ["management.resource_group"],
  "network.subnet": ["network.vpc"],
  "compute.virtual_machine": ["network.subnet"],
  "database.postgres": ["network.subnet"],
  "storage.object": ["management.resource_group"],
  "security.key_vault": ["management.resource_group"],
}

export function canDropIn(d: Rbx, id: string, group: string | null): Verdict {
  const r = d.resources.find((x) => x.id === id)
  const g = group ? d.resources.find((x) => x.id === group) : undefined
  const allowed = PARENTS[r?.type ?? ""] ?? []
  if (!g) return allowed.length ? { ok: false, reason: `${r?.name} must sit inside a ${allowed[0].split(".")[1].replace("_", " ")}` } : { ok: true }
  return allowed.includes(g.type) ? { ok: true } : { ok: false, reason: `${r?.name} can't go in ${g.name}` }
}
