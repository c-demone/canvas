import type { Status } from "../types"

/**
 * A status glyph in its colour. The glyph comes from the theme
 * (`--cv-glyph-<status>`), so colour never carries the status alone; running
 * adds a spinner ring, which stays still with reduced motion.
 */
export function StatusMark({ status, className = "" }: { status: Status | undefined; className?: string }) {
  if (!status) return null
  return (
    <span className={`cv-status cv-status--${status} ${className}`.trim()} role="img" aria-label={status} title={status}>
      <span className="cv-status__glyph" aria-hidden="true" />
    </span>
  )
}
