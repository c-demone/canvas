# Changelog

All notable changes to `@c-demone/canvas` are listed here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and versions follow
[Semantic Versioning](https://semver.org/) (0.x: minor versions may break).

## [Unreleased]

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
