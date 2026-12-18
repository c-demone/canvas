/** Port kinds as CSS: a port of kind `table` takes `--cv-port-table`, else `--cv-port`. */
export const portKind = (k: string | undefined): string => (k ?? "").toLowerCase().replace(/[^a-z0-9-]/g, "")

export const portColor = (k: string | undefined): string => {
  const name = portKind(k)
  return name ? `var(--cv-port-${name}, var(--cv-port))` : "var(--cv-port)"
}

/** Handle ids: `out:<port>` on the right, `in:<port>` on the left. */
export const OUT = "out:"
export const IN = "in:"
