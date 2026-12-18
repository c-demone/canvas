import type { Registry, ResolvedNodeKind } from "./registry"
import type { CanvasEdge, CanvasNode } from "./types"

export interface VisibleNode {
  node: CanvasNode
  kind: ResolvedNodeKind
  /** The visible parent group, if any. */
  parentId?: string
  isGroup: boolean
  /** Only for groups: drawn as one box. */
  collapsed: boolean
  /** Only for groups: every non-group node inside it, at any depth (for status counts). */
  members: string[]
  depth: number
}

export interface VisibleEdge {
  id: string
  source: string
  target: string
  kind?: string
  label?: string
  title?: string
  /** The original target nodes this line stands for (several when it enters a collapsed group). */
  targets: string[]
  /** How many original edges this line stands for. */
  count: number
  /** Ports, kept only while both ends are drawn as themselves (not inside a collapsed group). */
  sourcePort?: string
  targetPort?: string
}

export interface VisibleGraph {
  /** Parents always come before their children. */
  nodes: VisibleNode[]
  edges: VisibleEdge[]
  /** Original node id → the node drawn for it (itself, or the collapsed group holding it). */
  owner: Map<string, string>
}

/**
 * The graph as drawn: nodes inside a collapsed group are hidden, and edges to
 * or from them are redrawn to the group, merged when several become the same
 * line. Edges inside one collapsed group disappear.
 */
export function visibleGraph(
  nodes: CanvasNode[],
  edges: CanvasEdge[],
  registry: Registry,
  collapsedState: Readonly<Record<string, boolean>>,
): VisibleGraph {
  const byId = new Map(nodes.map((n) => [n.id, n]))
  const kindOf = (n: CanvasNode) => registry.getNode(n.kind)
  const isGroup = (n: CanvasNode | undefined) => !!n && !!kindOf(n).group
  // A parent must exist and be a group; otherwise the node sits at the top level.
  const parentOf = (n: CanvasNode) => (n.parentId && n.parentId !== n.id && isGroup(byId.get(n.parentId)) ? n.parentId : undefined)

  const children = new Map<string | undefined, CanvasNode[]>()
  for (const n of nodes) {
    const p = parentOf(n)
    const list = children.get(p) ?? []
    list.push(n)
    children.set(p, list)
  }

  const collapsed = (n: CanvasNode): boolean => {
    const g = kindOf(n).group
    if (!g || !g.collapsible) return false
    if (n.id in collapsedState) return collapsedState[n.id]
    const d = g.collapsed
    return typeof d === "function" ? d((children.get(n.id) ?? []).length) : !!d
  }

  const owner = new Map<string, string>()
  const out: VisibleNode[] = []
  const membersOf = new Map<string, string[]>()

  // Depth-first from the top level: parents before children, and a guard against cycles in parentId.
  const seen = new Set<string>()
  const visit = (n: CanvasNode, parent: string | undefined, hiddenBy: string | undefined, depth: number): string[] => {
    if (seen.has(n.id)) return []
    seen.add(n.id)
    const group = isGroup(n)
    const isCollapsed = group && collapsed(n)
    owner.set(n.id, hiddenBy ?? n.id)
    let entry: VisibleNode | undefined
    if (!hiddenBy) {
      entry = { node: n, kind: kindOf(n), parentId: parent, isGroup: group, collapsed: isCollapsed, members: [], depth }
      out.push(entry)
    }
    if (!group) return [n.id]
    const members: string[] = []
    for (const c of children.get(n.id) ?? []) {
      members.push(...visit(c, n.id, hiddenBy ?? (isCollapsed ? n.id : undefined), depth + 1))
    }
    membersOf.set(n.id, members)
    if (entry) entry.members = members
    return members
  }
  for (const n of children.get(undefined) ?? []) visit(n, undefined, undefined, 0)

  const merged = new Map<string, VisibleEdge>()
  for (const e of edges) {
    const s = owner.get(e.source)
    const t = owner.get(e.target)
    if (!s || !t || s === t) continue
    const direct = s === e.source && t === e.target
    // lines between ports stay apart; anything into a collapsed group merges
    const ported = direct && (e.sourcePort || e.targetPort)
    const key = `${s}\u0000${t}\u0000${e.kind ?? ""}${ported ? `\u0000${e.sourcePort ?? ""}\u0000${e.targetPort ?? ""}` : ""}`
    const found = merged.get(key)
    if (found) {
      found.count++
      if (!found.targets.includes(e.target)) found.targets.push(e.target)
      // A merged line's label no longer belongs to one edge.
      if (found.label !== e.label) found.label = undefined
      found.title = undefined
      continue
    }
    merged.set(key, {
      id: direct ? e.id : `cv:${s}->${t}:${e.kind ?? ""}`,
      source: s,
      target: t,
      kind: e.kind,
      label: e.label,
      title: e.title,
      targets: [e.target],
      count: 1,
      ...(ported ? { sourcePort: e.sourcePort, targetPort: e.targetPort } : {}),
    })
  }
  return { nodes: out, edges: [...merged.values()], owner }
}
