# @c-demone/canvas

<p>
<a href="https://github.com/c-demone/canvas/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/c-demone/canvas/actions/workflows/ci.yml/badge.svg?branch=main"></a>
<a href="https://www.npmjs.com/package/@c-demone/canvas"><img alt="npm" src="https://img.shields.io/npm/v/@c-demone/canvas?color=18c3ef"></a>
<img alt="React" src="https://img.shields.io/badge/react-19-3b6496">
<img alt="React Flow" src="https://img.shields.io/badge/React%20Flow-13-213c5e">
<a href="LICENSE"><img alt="License" src="https://img.shields.io/npm/l/@c-demone/canvas"></a>
</p>

A themeable graph canvas for React, built on [React Flow](https://reactflow.dev). Typed nodes and edges, live status, automatic layout and collapsible groups. It's the canvas shared by [Rubix](https://github.com/c-demone/rubix) and [catena-app](https://github.com/c-demone/catena-app), and each app keeps its own look.

- **Each app keeps its own format.** An adapter maps your model to `CanvasNode` and `CanvasEdge`; the canvas never reads or writes your documents.
- **Live status:** six statuses, each with a glyph and a colour. Updates are batched per animation frame. A change re-renders only the node it touches, so runs with hundreds of nodes stay smooth.
- **Automatic layout** with ELK (layered, left to right), or your own positions.
- **Groups:** containers, or a parameter sweep that collapses into one box with counts per status.
- **Read-only or edit mode.** Keyboard navigation: arrow keys move the selection, Enter opens the selected node.
- **Panels and dock:** right-side panels as closable tabs, plus a bottom dock.
- **Themes:** `catena` and `rubix` ship, each in dark and light. Every value is a `--cv-*` CSS variable.

## Install

```sh
npm install @c-demone/canvas @xyflow/react react react-dom zustand
```

## Use

```tsx
import "@xyflow/react/dist/base.css"
import "@c-demone/canvas/styles.css"
import "@c-demone/canvas/themes/catena.css"
import { Canvas, CanvasShell, createCanvasStore, createRegistry } from "@c-demone/canvas"

const registry = createRegistry()
  .node("job", { width: 200, height: 56 })
  .node("sweep", { group: { collapsible: true, collapsed: (n) => n > 12 } })
  .edge("afterok", { stroke: "solid" })
  .edge("data", { stroke: "solid" })
  .edge("afterany", { stroke: "dashed" })
  .edge("afternotok", { stroke: "dashed" })

const store = createCanvasStore()

// Live updates, e.g. from server-sent events:
events.addEventListener("state", (e) => {
  const { job, state } = JSON.parse(e.data)
  store.applyStatus({ id: job, status: toStatus(state) })
})

export function RunMonitor({ nodes, edges }) {
  const [selected, setSelected] = useState<string[]>([])
  return (
    <CanvasShell theme="catena" colorScheme="dark"
      panels={selected.length ? [{ id: "job", title: "Job details", content: <JobDetails id={selected[0]} /> }] : []}
      onPanelClose={() => setSelected([])}
      dock={{ title: "Run log", content: <RunLog /> }}>
      <Canvas nodes={nodes} edges={edges} registry={registry} store={store}
        theme="catena" mode="view" layout="auto"
        selected={selected} onSelectionChange={setSelected} onOpen={(id) => setSelected([id])} />
    </CanvasShell>
  )
}
```

### Nodes and edges

```ts
interface CanvasNode {
  id: string
  kind?: string         // a registered kind; "default" if left out
  label: string
  subtitle?: string
  parentId?: string     // the group it sits in
  position?: XY         // layout="manual" only
  size?: Size           // overrides the kind's size
  status?: Status       // starting status; later changes go through the store
  data?: unknown        // for your own node bodies
  ports?: { in?: Port[]; out?: Port[] }   // data in and out, one row each
}

interface Port {
  id: string
  label?: string        // the id if left out
  kind?: string         // picks the colour: --cv-port-<kind>
}

interface CanvasEdge {
  id: string
  source: string
  target: string
  kind?: string
  label?: string
  title?: string        // tooltip
  sourcePort?: string   // an output of the source: the line starts at its dot
  targetPort?: string   // an input of the target: the line ends at its dot
}
```

### Ports

A node with `ports` grows a row per input/output pair under its head. Inputs sit on the left edge as hollow dots, outputs on the right as filled dots, each labelled. An edge with `sourcePort` and `targetPort` runs from dot to dot, thicker (`--cv-port-edge-width`) and in the port's colour. Edges without ports still float between the boxes, and with ports on the sides, they start from the bottom edge instead. The catena theme colours `table` cyan and `files`/`blob` violet; any other kind takes `--cv-port`. Lines into a collapsed group merge as usual and lose their ports.

A left-to-right line that would cross another box goes round it instead: out of its start, along a lane above or below the boxes in its way, and into its end, with rounded corners (up to 300 nodes; bigger graphs keep plain curves).

A kind can replace a node's body with its own component (`component`), which receives `{ node, status, selected, mode }`. With `frame: "full"` it can also replace the frame.

### Status

| Status | Glyph | Token |
|---|---|---|
| pending | ○ | `--cv-status-pending` |
| running | ◐ + spinner | `--cv-status-running` |
| completed | ✓ | `--cv-status-completed` |
| failed | × | `--cv-status-failed` |
| cancelled | ⊘ | `--cv-status-cancelled` |
| skipped | – | `--cv-status-skipped` |

A theme can change a glyph with `--cv-glyph-<status>`. Colour never carries a status alone. With reduced motion, the spinner stays still.

### Layout

- `layout="auto"` lays the graph out with ELK every time its structure changes. A status change never triggers a layout.
- `layout="manual"` uses the nodes' own positions. For a "Tidy up" command, call `layoutGraph(visibleGraph(...))` yourself.
- For big graphs, run ELK in a Web Worker through `layoutConfig.createElk`.

### Editing

`mode="edit"` turns on dragging, connecting and resizing. These hooks are available:

| Hook | Purpose |
|---|---|
| `canConnect(source, target) → { ok, reason }` | Refuse a line, for example one that would create a cycle |
| `onConnect` | A line was drawn |
| `canConnectPorts(source, port, target, targetPort \| null)` | Refuse a line from an output port; `targetPort` is null when it was dropped on the node's body |
| `onConnectPorts` | A line was drawn from an output port to an input, or onto a node's body (the app may make a new input) |
| `canDrop(id, group) → { ok, reason }` | Refuse a drop into a group |
| `onReparent` | A node moved into another group |
| `onLayoutChange` | Nodes were moved or resized |

When a hook refuses, its reason is shown on the canvas. In edit mode, plain arrow keys nudge the selected nodes, and Alt+arrow moves the selection.

## Develop

```sh
npm install
npm run storybook   # http://localhost:6006
npm run check       # typecheck, tests, build
```

The stories include a reference adapter for each app:

- catena: graph JSON from `GET /api/v1/runs/{id}/graph` and `manifests/to-graph`;
- Rubix: a `.rbx` file.

Each adapter runs on mock data. The 500-node story shows a frame counter.

## Publishing

1. Raise the version in `package.json` and `CHANGELOG.md`, then merge.
2. Tag and push: `git tag v0.1.0 && git push origin v0.1.0`.
3. The publish workflow runs the checks and publishes to npm with provenance.

**The first time only** (npm's trusted publishing can only be set up on a package that
already exists, so the first version is published with a token):

1. On npmjs.com: *Access Tokens* → *Generate New Token* → *Granular Access Token*, with
   *Read and write* on packages and the `@c-demone` scope, and *Bypass two-factor
   authentication* ticked (a workflow can't type a 2FA code). A short expiry, like 7 days,
   is enough.
2. In this repository: *Settings* → *Secrets and variables* → *Actions* → *New repository
   secret*, name `NPM_TOKEN`, value the token.
3. Tag and push `v0.1.0`; the publish workflow publishes with the token.
4. On npmjs.com, the package's *Settings* → *Trusted publishing*: add GitHub Actions with
   repository `c-demone/canvas`, workflow `publish.yml`, environment `npm`.
5. Delete the `NPM_TOKEN` secret and the token. From then on tags publish through trusted
   publishing, with no token anywhere.

## Licence

Apache-2.0. See [LICENSE](LICENSE).
