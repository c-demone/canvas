import { useRef, useState, type PointerEvent, type ReactNode } from "react"

export interface PanelTab {
  id: string
  title: ReactNode
  content: ReactNode
  /** Shows a ✕ on the tab (default true). */
  closable?: boolean
}

export interface DockSlot {
  title?: ReactNode
  content: ReactNode
  /** Controlled open state; leave out to let the shell keep it. */
  open?: boolean
  onOpenChange?: (open: boolean) => void
  /** Starting height in px (default 220). */
  height?: number
  /** Called when the user finishes resizing, so the app can remember it. */
  onHeightChange?: (height: number) => void
}

export interface CanvasShellProps {
  /** The canvas (or anything else) in the middle. */
  children: ReactNode
  /** Right-side panels as tabs (Rubix: Inspector, Review, Assistant; catena: job details). */
  panels?: PanelTab[]
  /** Controlled active tab; leave out to let the shell keep it. */
  activePanel?: string
  onPanelChange?: (id: string) => void
  /** A tab's ✕: the app removes it from `panels`. */
  onPanelClose?: (id: string) => void
  /** Starting panel width in px (default 360). */
  panelWidth?: number
  onPanelWidthChange?: (width: number) => void
  /** The bottom dock (Rubix's deploy dock, catena's run log). */
  dock?: DockSlot
  theme?: string
  colorScheme?: "dark" | "light"
  className?: string
}

/** Drags a size between min and max; reports the final value on release. */
function useDrag(initial: number, min: number, max: number, axis: "x" | "y", onDone?: (v: number) => void) {
  const [size, setSize] = useState(initial)
  const start = useRef<{ pos: number; size: number } | null>(null)
  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    start.current = { pos: axis === "x" ? e.clientX : e.clientY, size }
  }
  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    if (!start.current) return
    // The panel grows leftwards and the dock upwards, so moving towards the canvas grows them.
    const delta = start.current.pos - (axis === "x" ? e.clientX : e.clientY)
    setSize(Math.max(min, Math.min(max, start.current.size + delta)))
  }
  const onPointerUp = () => {
    if (start.current) onDone?.(size)
    start.current = null
  }
  return { size, handle: { onPointerDown, onPointerMove, onPointerUp } }
}

/**
 * The frame around the canvas: right-side panels as closable tabs and a
 * bottom dock, both resizable. The canvas never shifts when switching tabs.
 * The top bar stays each app's own.
 */
export function CanvasShell(props: CanvasShellProps) {
  const { panels = [], dock } = props
  const [ownActive, setOwnActive] = useState<string | undefined>(panels[0]?.id)
  const activeId = props.activePanel ?? (panels.some((p) => p.id === ownActive) ? ownActive : panels[0]?.id)
  const active = panels.find((p) => p.id === activeId)
  const [ownOpen, setOwnOpen] = useState(true)
  const dockOpen = dock?.open ?? ownOpen
  const panel = useDrag(props.panelWidth ?? 360, 240, 720, "x", props.onPanelWidthChange)
  const dockSize = useDrag(dock?.height ?? 220, 96, 640, "y", dock?.onHeightChange)

  const choose = (id: string) => {
    setOwnActive(id)
    props.onPanelChange?.(id)
  }
  const toggleDock = () => {
    setOwnOpen(!dockOpen)
    dock?.onOpenChange?.(!dockOpen)
  }

  return (
    <div className={`cv-shell ${props.className ?? ""}`} data-cv-theme={props.theme} data-cv-scheme={props.colorScheme}>
      <div className="cv-shell__main">
        <div className="cv-shell__canvas">{props.children}</div>
        {dock && (
          <section className={`cv-dock ${dockOpen ? "is-open" : ""}`} style={dockOpen ? { height: dockSize.size } : undefined} aria-label="Dock">
            {dockOpen && <div className="cv-dock__grip" role="separator" aria-orientation="horizontal" aria-label="Resize dock" {...dockSize.handle} />}
            <header className="cv-dock__head">
              <button className="cv-dock__toggle" onClick={toggleDock} aria-expanded={dockOpen}>
                {dockOpen ? "▾" : "▴"}
              </button>
              <span className="cv-dock__title">{dock.title}</span>
            </header>
            {dockOpen && <div className="cv-dock__body">{dock.content}</div>}
          </section>
        )}
      </div>
      {active && (
        <aside className="cv-panel" style={{ width: panel.size }}>
          <div className="cv-panel__grip" role="separator" aria-orientation="vertical" aria-label="Resize panel" {...panel.handle} />
          <div className="cv-panel__tabs" role="tablist">
            {panels.map((p) => (
              <div key={p.id} className={`cv-tab ${p.id === activeId ? "is-active" : ""}`}>
                <button role="tab" aria-selected={p.id === activeId} className="cv-tab__btn" onClick={() => choose(p.id)}>
                  {p.title}
                </button>
                {p.closable !== false && (
                  <button className="cv-tab__close" aria-label="Close" onClick={() => props.onPanelClose?.(p.id)}>
                    ✕
                  </button>
                )}
              </div>
            ))}
          </div>
          <div className="cv-panel__body" role="tabpanel">{active.content}</div>
        </aside>
      )}
    </div>
  )
}
