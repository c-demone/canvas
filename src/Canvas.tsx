import {
  Background, BackgroundVariant, ConnectionMode, Controls, ReactFlow, ReactFlowProvider, SelectionMode, useNodesInitialized, useReactFlow,
  type Edge, type FitViewOptions, type IsValidConnection, type Node, type NodeChange, type OnConnectEnd,
} from "@xyflow/react"
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react"
import { useStore } from "zustand"
import { CanvasContext, type CanvasContextValue } from "./context"
import { edgeTypes, type CvEdgeData } from "./edges/CvEdge"
import { visibleGraph, type VisibleGraph } from "./groups"
import { ARROWS, nearest } from "./keyboard"
import { layoutGraph, sizeOf, structureKey, type Box, type LayoutConfig } from "./layout"
import { nodeTypes, type CvNodeData } from "./nodes/CvNode"
import { IN, OUT } from "./ports"
import type { Registry } from "./registry"
import { createCanvasStore, type CanvasStore, type StatusUpdate } from "./store"
import type { CanvasEdge, CanvasNode, Size, Verdict, XY } from "./types"

export interface LayoutChange {
  id: string
  /** New position, relative to the node's parent group. */
  position?: XY
  size?: Size
}

export interface CanvasProps {
  nodes: CanvasNode[]
  edges: CanvasEdge[]
  registry: Registry
  /** Live status and collapsed groups. Create one with createCanvasStore() to push updates from outside. */
  store?: CanvasStore
  /** Theme name, matched by the theme CSS (`rubix`, `catena`, or your own). */
  theme?: string
  colorScheme?: "dark" | "light"
  /** "view": read-only (select, open, pan, zoom, expand groups). "edit": drag, connect, resize. */
  mode?: "view" | "edit"
  /** "auto": ELK lays the graph out on every structural change. "manual": positions come from the nodes. */
  layout?: "auto" | "manual"
  layoutConfig?: LayoutConfig
  /** Selected node ids (controlled). Leave out to let the canvas keep its own. */
  selected?: string[]
  onSelectionChange?: (ids: string[]) => void
  /** Enter or double-click on a node. */
  onOpen?: (id: string) => void

  // ── Editing (unstable until 0.2) ────────────────────────────────────────
  /** May a line go from source to target? A refusal's reason is shown. */
  canConnect?: (source: string, target: string) => Verdict
  onConnect?: (source: string, target: string) => void
  /**
   * May a line go from an output port to a target? `targetPort` is the input it was
   * dropped on, or null when it was dropped on the node's body (the app may make a new input).
   */
  canConnectPorts?: (source: string, sourcePort: string, target: string, targetPort: string | null) => Verdict
  onConnectPorts?: (source: string, sourcePort: string, target: string, targetPort: string | null) => void
  /** May a node be dropped into a group (or onto the top level, `null`)? */
  canDrop?: (id: string, group: string | null) => Verdict
  /** A node dropped into another group (or the top level), at a position relative to it. */
  onReparent?: (id: string, group: string | null, position: XY) => void
  /** Nodes moved or resized (positions relative to their parent). */
  onLayoutChange?: (changes: LayoutChange[]) => void

  /**
   * How the canvas fits the graph into view: when it first appears, and (read-only) each time
   * the graph's shape changes after layout. `minZoom` keeps labels readable in a small pane;
   * the rest can be panned to. Default `{ padding: "8%", maxZoom: 1.25 }`.
   */
  fitOptions?: Pick<FitViewOptions, "padding" | "minZoom" | "maxZoom">
  /** Pan/zoom buttons (default on). */
  controls?: boolean
  /** Dotted background (default on). */
  background?: boolean
  className?: string
  /** Shown over the canvas, inside React Flow (toolbars, legends). */
  children?: ReactNode
}

/**
 * The canvas. Each app passes its own nodes and edges (from an adapter), a
 * registry of kinds and a theme. Wrap it in your own ReactFlowProvider if you
 * need React Flow's hooks outside it; otherwise it brings its own.
 */
export function Canvas(props: CanvasProps) {
  return (
    <ReactFlowProvider>
      <CanvasInner {...props} />
    </ReactFlowProvider>
  )
}

/** The node under the pointer where a line was let go, if any. */
function nodeAt(event: MouseEvent | TouchEvent): string | undefined {
  const pt = "changedTouches" in event ? event.changedTouches[0] : event
  if (!pt || typeof document === "undefined" || !document.elementFromPoint) return undefined
  const el = document.elementFromPoint(pt.clientX, pt.clientY)
  return (el?.closest(".react-flow__node") as HTMLElement | null)?.dataset.id
}

type FlowNode = Node<CvNodeData>
type FlowEdge = Edge<CvEdgeData>

function CanvasInner(props: CanvasProps) {
  const { nodes, edges, registry, mode = "view", layout = "auto", layoutConfig } = props
  const [ownStore] = useState(() => createCanvasStore())
  const store = props.store ?? ownStore
  const flow = useReactFlow()
  const wrapper = useRef<HTMLDivElement>(null)

  // Starting statuses from the nodes; later ones arrive through the store.
  useEffect(() => {
    const seed: StatusUpdate[] = []
    for (const n of nodes) if (n.status) seed.push({ id: n.id, status: n.status })
    if (seed.length) {
      store.applyStatus(seed)
      store.flush()
    }
  }, [nodes, store])

  const collapsed = useStore(store, (s) => s.collapsed)
  const visible = useMemo(() => visibleGraph(nodes, edges, registry, collapsed), [nodes, edges, registry, collapsed])
  // Stable data objects: a selection change doesn't re-render every node.
  const dataById = useMemo(() => new Map(visible.nodes.map((v) => [v.node.id, { v }])), [visible])

  // ── Layout ──────────────────────────────────────────────────────────────
  const key = useMemo(() => structureKey(visible), [visible])
  const [auto, setAuto] = useState<{ key: string; boxes: Map<string, Box> } | null>(null)
  const latest = useRef(key)
  const configRef = useRef(layoutConfig)
  configRef.current = layoutConfig
  useEffect(() => {
    if (layout !== "auto") return
    latest.current = key
    let live = true
    layoutGraph(visible, configRef.current).then((boxes) => {
      if (live && latest.current === key) setAuto({ key, boxes })
    }).catch((err) => console.error("@c-demone/canvas: layout failed", err))
    return () => { live = false }
    // `visible` changes with `key`; statuses never reach here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, layout])

  // Moves and resizes from editing, until the app's nodes catch up.
  const [moved, setMoved] = useState<Record<string, XY>>({})
  const [resized, setResized] = useState<Record<string, Size>>({})
  useEffect(() => { setMoved({}); setResized({}) }, [nodes])

  const boxOf = useCallback((g: VisibleGraph, id: string): Box | undefined => {
    if (layout === "auto") return auto?.boxes.get(id)
    const v = g.nodes.find((x) => x.node.id === id)
    if (!v) return undefined
    return { ...(v.node.position ?? { x: 0, y: 0 }), ...sizeOf(v) }
  }, [layout, auto])

  // ── Selection ───────────────────────────────────────────────────────────
  const [ownSel, setOwnSel] = useState<string[]>([])
  const selected = props.selected ?? ownSel
  const onSelectionChange = props.onSelectionChange
  const select = useCallback((ids: string[]) => {
    setOwnSel(ids)
    onSelectionChange?.(ids)
  }, [onSelectionChange])
  const selSet = useMemo(() => new Set(selected), [selected])

  // ── React Flow nodes and edges ──────────────────────────────────────────
  const ready = layout === "manual" || !!auto
  const flowNodes = useMemo<FlowNode[]>(() => {
    if (!ready) return []
    const out: FlowNode[] = []
    for (const v of visible.nodes) {
      const id = v.node.id
      const box = boxOf(visible, id)
      const size = resized[id] ?? (box ? { width: box.width, height: box.height } : sizeOf(v))
      out.push({
        id,
        type: v.isGroup ? "cvGroup" : "cvNode",
        position: moved[id] ?? (box ? { x: box.x, y: box.y } : { x: 0, y: 0 }),
        parentId: v.parentId,
        data: dataById.get(id)!,
        width: size.width,
        height: size.height,
        style: { width: size.width, height: size.height },
        hidden: !box && layout === "auto",
        selected: selSet.has(id),
        draggable: mode === "edit",
        connectable: mode === "edit",
        zIndex: v.isGroup && !v.collapsed ? v.depth - 100 : v.depth,
      })
    }
    return out
  }, [ready, visible, boxOf, resized, moved, dataById, selSet, mode, layout])

  const flowDir = (layoutConfig?.direction ?? "RIGHT") === "RIGHT" && layout === "auto"
  const flowEdges = useMemo<FlowEdge[]>(() => {
    const byId = new Map(visible.nodes.map((v) => [v.node.id, v.node]))
    return visible.edges.map((e) => {
      // a port line needs both ports to exist on the nodes as drawn
      const out = e.sourcePort ? byId.get(e.source)?.ports?.out?.find((p) => p.id === e.sourcePort) : undefined
      const inn = e.targetPort ? byId.get(e.target)?.ports?.in?.find((p) => p.id === e.targetPort) : undefined
      const port = out && inn ? { kind: out.kind ?? inn.kind } : undefined
      return {
        id: e.id,
        source: e.source,
        target: e.target,
        ...(port ? { sourceHandle: OUT + out!.id, targetHandle: IN + inn!.id } : {}),
        type: "cv",
        label: e.label,
        selectable: false,
        focusable: false,
        data: { kind: registry.getEdge(e.kind), targets: e.targets, count: e.count, title: e.title, flow: flowDir, port },
      }
    })
  }, [visible, registry, flowDir])

  // ── Fitting the view ────────────────────────────────────────────────────
  // React Flow's own fitView runs on its first render, before automatic layout has placed
  // anything; fit again once the nodes are laid out and measured. In edit mode only the first
  // time, so adding a box doesn't move the view under the person's hands.
  const fitRef = useRef(props.fitOptions)
  fitRef.current = props.fitOptions
  const fitted = useRef<string | null>(null)
  const measured = useNodesInitialized()
  useEffect(() => {
    if (!ready || !measured || !flowNodes.length) return
    if (fitted.current === key || (mode === "edit" && fitted.current !== null)) return
    const first = fitted.current === null
    fitted.current = key
    const id = requestAnimationFrame(() => {
      void flow.fitView({ padding: "8%", maxZoom: 1.25, ...fitRef.current, duration: first ? 0 : 200 })
    })
    return () => cancelAnimationFrame(id)
  }, [ready, measured, key, flowNodes.length, mode, flow])

  // ── Messages (refused connections and drops) ────────────────────────────
  const [message, setMessage] = useState<string | null>(null)
  useEffect(() => {
    if (!message) return
    const t = setTimeout(() => setMessage(null), 3500)
    return () => clearTimeout(t)
  }, [message])

  // ── Changes from React Flow ─────────────────────────────────────────────
  const onNodesChange = useCallback((changes: Iterable<NodeChange<FlowNode>>) => {
    let nextSel: Set<string> | null = null
    const layoutChanges: LayoutChange[] = []
    for (const c of changes) {
      if (c.type === "select") {
        nextSel ??= new Set(selected)
        if (c.selected) nextSel.add(c.id)
        else nextSel.delete(c.id)
      } else if (c.type === "position" && c.position && mode === "edit") {
        setMoved((m) => ({ ...m, [c.id]: c.position! }))
        if (c.dragging === false) layoutChanges.push({ id: c.id, position: c.position })
      } else if (c.type === "dimensions" && c.dimensions && c.resizing !== undefined && mode === "edit") {
        setResized((r) => ({ ...r, [c.id]: c.dimensions! }))
        if (c.resizing === false) layoutChanges.push({ id: c.id, size: c.dimensions })
      }
    }
    if (nextSel) select([...nextSel])
    if (layoutChanges.length) props.onLayoutChange?.(layoutChanges)
  }, [selected, select, mode, props])

  const canConnect = props.canConnect
  const canConnectPorts = props.canConnectPorts
  const isValidConnection: IsValidConnection = useCallback((c) => {
    if (!c.source || !c.target || c.source === c.target) return false
    if (c.sourceHandle?.startsWith(OUT)) {
      // from a port: only onto an input
      if (!c.targetHandle?.startsWith(IN)) return false
      return canConnectPorts ? canConnectPorts(c.source, c.sourceHandle.slice(OUT.length), c.target, c.targetHandle.slice(IN.length)).ok : true
    }
    return canConnect ? canConnect(c.source, c.target).ok : true
  }, [canConnect, canConnectPorts])

  const onConnectEnd: OnConnectEnd = useCallback((event, state) => {
    const from = state.fromNode?.id
    // dropped on a node's body (not a handle): find the node under the pointer
    const to = state.toNode?.id ?? nodeAt(event)
    if (!from || !to || from === to) return
    const fromHandle = state.fromHandle?.id ?? null
    if (fromHandle?.startsWith(OUT)) {
      const port = fromHandle.slice(OUT.length)
      const toHandle = state.toHandle?.id ?? null
      const into = toHandle?.startsWith(IN) ? toHandle.slice(IN.length) : null
      const verdict = canConnectPorts ? canConnectPorts(from, port, to, into) : { ok: true as const }
      if (verdict.ok) props.onConnectPorts?.(from, port, to, into)
      else setMessage(verdict.reason)
      return
    }
    const verdict = canConnect ? canConnect(from, to) : { ok: true as const }
    if (verdict.ok) props.onConnect?.(from, to)
    else setMessage(verdict.reason)
  }, [canConnect, canConnectPorts, props])

  const onNodeDragStop = useCallback((_: unknown, node: FlowNode) => {
    if (mode !== "edit" || !props.canDrop) return
    const groups = flow.getIntersectingNodes(node).filter((n) => n.type === "cvGroup" && n.id !== node.id && !(n.data as CvNodeData).v.collapsed)
    // No dropping a group into itself or something inside it.
    const inside = (child: string, ancestor: string): boolean => {
      let p = flow.getInternalNode(child)?.parentId
      while (p) { if (p === ancestor) return true; p = flow.getInternalNode(p)?.parentId }
      return false
    }
    const area = (n: Node) => (n.measured?.width ?? n.width ?? 0) * (n.measured?.height ?? n.height ?? 0)
    const target = groups.filter((g) => !inside(g.id, node.id)).sort((a, b) => area(a) - area(b))[0]?.id ?? null
    const current = node.parentId ?? null
    if (target === current) return
    const verdict = props.canDrop(node.id, target)
    if (!verdict.ok) {
      setMoved((m) => { const { [node.id]: _drop, ...rest } = m; return rest })
      setMessage(verdict.reason)
      return
    }
    const abs = flow.getInternalNode(node.id)?.internals.positionAbsolute ?? node.position
    const base = target ? flow.getInternalNode(target)?.internals.positionAbsolute ?? { x: 0, y: 0 } : { x: 0, y: 0 }
    props.onReparent?.(node.id, target, { x: abs.x - base.x, y: abs.y - base.y })
  }, [mode, props, flow])

  // ── Keyboard: arrows move the selection, Enter opens, Esc clears ───────
  const onOpen = props.onOpen
  const onKeyDown = useCallback((e: KeyboardEvent) => {
    const target = e.target as HTMLElement
    if (target.closest("input, textarea, select, [contenteditable='true']")) return
    const dir = ARROWS[e.key]
    if (dir) {
      // In edit mode plain arrows nudge selected nodes (React Flow); Alt+arrow moves the selection.
      if (mode === "edit" && !e.altKey) return
      const candidates = flowNodes
        .filter((n) => !n.hidden && !(n.type === "cvGroup" && !n.data.v.collapsed))
        .map((n) => {
          const i = flow.getInternalNode(n.id)
          const p = i?.internals.positionAbsolute ?? n.position
          return { id: n.id, rect: { x: p.x, y: p.y, w: n.width ?? 0, h: n.height ?? 0 } }
        })
      if (!candidates.length) return
      e.preventDefault()
      const cur = selected.length ? candidates.find((c) => c.id === selected[selected.length - 1]) : undefined
      const next = cur
        ? nearest(cur.rect, candidates.filter((c) => c.id !== cur.id), dir)
        : [...candidates].sort((a, b) => a.rect.x - b.rect.x || a.rect.y - b.rect.y)[0].id
      if (!next) return
      select([next])
      const c = candidates.find((x) => x.id === next)!
      const box = wrapper.current?.getBoundingClientRect()
      if (box) {
        const tl = flow.flowToScreenPosition({ x: c.rect.x, y: c.rect.y })
        const br = flow.flowToScreenPosition({ x: c.rect.x + c.rect.w, y: c.rect.y + c.rect.h })
        if (tl.x < box.left || tl.y < box.top || br.x > box.right || br.y > box.bottom) {
          flow.setCenter(c.rect.x + c.rect.w / 2, c.rect.y + c.rect.h / 2, { zoom: flow.getZoom(), duration: 200 })
        }
      }
      return
    }
    if (e.key === "Enter" && selected.length === 1) {
      e.preventDefault()
      onOpen?.(selected[0])
    } else if (e.key === "Escape" && selected.length) {
      select([])
    }
  }, [mode, flowNodes, flow, selected, select, onOpen])

  const ctx = useMemo<CanvasContextValue>(() => ({ store, registry, mode, onOpen }), [store, registry, mode, onOpen])
  const edit = mode === "edit"

  return (
    <CanvasContext.Provider value={ctx}>
      <div ref={wrapper} className={`cv-root ${props.className ?? ""}`} data-cv-theme={props.theme} data-cv-scheme={props.colorScheme}
        data-cv-mode={mode} tabIndex={0} onKeyDown={onKeyDown} aria-label="Graph canvas">
        <ReactFlow<FlowNode, FlowEdge>
          nodes={flowNodes} edges={flowEdges} nodeTypes={nodeTypes} edgeTypes={edgeTypes}
          onNodesChange={onNodesChange}
          nodesDraggable={edit} nodesConnectable={edit} elementsSelectable edgesFocusable={false}
          connectionMode={ConnectionMode.Loose} isValidConnection={isValidConnection} onConnectEnd={onConnectEnd}
          onNodeDragStop={onNodeDragStop}
          onNodeDoubleClick={(_, n) => onOpen?.(n.id)} onPaneClick={() => select([])}
          selectionOnDrag={edit} panOnDrag={edit ? [1] : true} panOnScroll={edit} zoomOnScroll={!edit} selectionMode={SelectionMode.Full}
          multiSelectionKeyCode={edit ? ["Shift", "Meta", "Control"] : null} deleteKeyCode={null}
          disableKeyboardA11y={!edit} snapToGrid={edit} snapGrid={[11, 11]}
          fitView fitViewOptions={{ padding: "8%", maxZoom: 1.25, ...props.fitOptions }}
          onlyRenderVisibleElements={flowNodes.length > 200} minZoom={0.1}
          proOptions={{ hideAttribution: true }}>
          {props.background !== false && <Background variant={BackgroundVariant.Dots} gap={22} size={1} color="var(--cv-grid)" />}
          {props.controls !== false && <Controls showInteractive={false} />}
          {props.children}
        </ReactFlow>
        {message && <div className="cv-toast" role="status">{message}</div>}
      </div>
    </CanvasContext.Provider>
  )
}
