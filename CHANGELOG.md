# Changelog

All notable changes to `@c-demone/canvas` are listed here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and versions follow
[Semantic Versioning](https://semver.org/) (0.x: minor versions may break).

## [Unreleased]

## [0.2.0] - 2026-12-17

The editing API is stable from this release.

### Added
- Ports: `CanvasNode.ports` (`in` and `out`, each `{ id, label?, kind? }`) draws a row per input/output pair under the node's head, with hollow input dots on the left edge and filled output dots on the right. Nodes grow to fit, and automatic layout uses the taller size.
- `CanvasEdge.sourcePort` / `targetPort`: a line from an output's dot to an input's, thicker (`--cv-port-edge-width`, 2.5px) and in the port kind's colour (`--cv-port-<kind>`, else `--cv-port`).
- `canConnectPorts` / `onConnectPorts`: in edit mode, dragging from an output onto an input, or onto a node's body (`targetPort: null`), with the same refusal messages as `canConnect`. Inputs a line may land on are highlighted while you drag.
- catena theme: `--cv-port-table` (cyan) and `--cv-port-files` / `--cv-port-blob` (violet), in dark and light.
- Exports: `Port`, `portColor`, `portKind`, `PORT_ROW`, `PORT_PAD`.
- `fitOptions` (`padding`, `minZoom`, `maxZoom`): how the view fits the graph.
- Lines go round boxes: a left-to-right line that would cross a box runs along a lane above or below everything in its way (the shorter detour) with rounded corners, and its label sits on the lane. It follows boxes as they're dragged. Graphs of over 300 nodes keep plain curves.

### Fixed
- The view fits the graph once automatic layout has placed and measured the nodes. React Flow's own fit ran before layout, so small graphs could open zoomed far out. Read-only canvases fit again when the graph's shape changes; edit mode fits only the first time.

### Changed
- On a node with ports, a plain line's handles move to the top and bottom edges, clear of the port dots.

## [0.1.0] - 2026-12-16

First release, for catena-app's read-only run monitor.

### Added
- `<Canvas>` on React Flow 13: nodes and edges from each app's adapter, read-only (`mode="view"`) and edit modes.
- Registry of node and edge kinds (`createRegistry`): sizes, custom node bodies, groups, edge stroke (solid, dashed, dotted) and arrowheads.
- Live status: six statuses (pending, running, completed, failed, cancelled, skipped) with a glyph and colour each and a spinner for running; `createCanvasStore` with `setStatus`, `applyStatus` (batched per animation frame), `replaceStatus`. A status change re-renders only that node and the edges into it.
- Edges turn `--cv-edge-active` while a target is running.
- Automatic layout with ELK (layered, left to right), groups as compound nodes; `layout="manual"` keeps the app's positions; `layoutGraph` for a "Tidy up" command.
- Generic groups: containers, or collapsible groups (a parameter sweep) that collapse into one box with counts per status; edges into a collapsed group are merged.
- Keyboard: arrow keys move the selection (Alt+arrow in edit mode), Enter opens, Esc clears.
- `<CanvasShell>`: right-side panels as closable tabs and a resizable bottom dock.
- Themes `catena` and `rubix`, dark and light, all values as `--cv-*` tokens.
- Editing hooks (unstable until 0.2): `canConnect`, `onConnect`, `canDrop`, `onReparent`, `onLayoutChange`.
- Storybook: catena run monitor (live, snapshot, from YAML), a 500-node run with a fake event stream, a Rubix diagram (edit, view, imported with automatic layout) and the statuses.
