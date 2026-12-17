import type { Meta, StoryObj } from "@storybook/react-vite"
import { StatusMark, STATUSES } from "../src"

/** The six statuses in both shipped themes: glyph and colour together. */
function Statuses({ scheme }: { scheme: "dark" | "light" }) {
  return (
    <div style={{ display: "flex", height: "100%" }}>
      {["catena", "rubix"].map((theme) => (
        <div key={theme} className="cv-root" data-cv-theme={theme} data-cv-scheme={scheme} style={{ flex: 1, padding: 24, background: theme === "rubix" ? (scheme === "dark" ? "#0a0c10" : "#eef2f7") : undefined }}>
          <h3 style={{ margin: "0 0 12px", font: "600 13px var(--cv-font)" }}>{theme}</h3>
          {STATUSES.map((s) => (
            <div key={s} style={{ display: "flex", alignItems: "center", gap: 10, height: 28, font: "12px var(--cv-mono)" }}>
              <StatusMark status={s} />
              <span className={`cv-status--${s}`}>{s}</span>
              <code style={{ color: "var(--cv-text-dim)" }}>var(--cv-status-{s})</code>
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

const meta: Meta<typeof Statuses> = {
  title: "Design/Statuses",
  component: Statuses,
  render: (_, { globals }) => <Statuses scheme={globals.scheme ?? "dark"} />,
}
export default meta
export const Both: StoryObj<typeof Statuses> = {}
