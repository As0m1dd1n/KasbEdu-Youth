/** Extend the DOM lib type with the (non-standard, Chromium-only) Network
 * Information API — not in TS's built-in `Navigator` typing. */
interface NavigatorConnection {
  saveData?: boolean
  effectiveType?: 'slow-2g' | '2g' | '3g' | '4g'
}

/**
 * Gate for expensive visual features (WebGL hero, heavy stagger/parallax).
 * CLAUDE.md is explicit that the real users here are texnikum staff "often
 * on slow or unreliable connections" — this is the one check every heavy
 * effect must pass before it's allowed to mount.
 */
export function prefersHeavyVisuals(): boolean {
  if (typeof window === 'undefined') return false
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false

  const connection = (navigator as Navigator & { connection?: NavigatorConnection }).connection
  if (connection?.saveData) return false
  if (connection?.effectiveType === 'slow-2g' || connection?.effectiveType === '2g') return false

  return true
}
