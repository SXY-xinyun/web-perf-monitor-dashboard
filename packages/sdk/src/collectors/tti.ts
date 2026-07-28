import type { CoreMetrics } from '../types'
import { observeEntries, supportsEntryType } from './observe'

type TtiCallback = (partial: Partial<CoreMetrics>) => void

/**
 * Approximate Time to Interactive.
 * Primary: Navigation Timing `domInteractive`.
 * Refined: after FCP, push TTI to end of last long-task if later than domInteractive.
 */
export function collectTti(onUpdate: TtiCallback): () => void {
  let tti: number | null = null
  let lastLongTaskEnd = 0

  const report = (value: number) => {
    if (!Number.isFinite(value) || value <= 0) return
    if (tti != null && value <= tti) return
    tti = value
    onUpdate({ tti })
  }

  const fromNavigation = (): number | null => {
    try {
      const nav = performance.getEntriesByType('navigation')[0] as
        | PerformanceNavigationTiming
        | undefined
      if (nav && Number.isFinite(nav.domInteractive) && nav.domInteractive > 0) {
        return nav.domInteractive
      }
    } catch {
      /* ignore */
    }
    try {
      const t = performance.timing
      if (t?.domInteractive && t.navigationStart) {
        const v = t.domInteractive - t.navigationStart
        return v > 0 ? v : null
      }
    } catch {
      /* ignore */
    }
    return null
  }

  const base = fromNavigation()
  if (base != null) report(base)

  const cleanups: Array<() => void> = []

  if (supportsEntryType('longtask')) {
    cleanups.push(
      observeEntries('longtask', (entries) => {
        for (const entry of entries) {
          const end = entry.startTime + entry.duration
          if (end > lastLongTaskEnd) lastLongTaskEnd = end
        }
        const candidate = Math.max(base ?? 0, lastLongTaskEnd)
        if (candidate > 0) report(candidate)
      }),
    )
  }

  // Re-check navigation after load settles
  const onLoad = () => {
    const v = fromNavigation()
    if (v != null) report(Math.max(v, lastLongTaskEnd))
  }
  if (document.readyState === 'complete') {
    onLoad()
  } else {
    window.addEventListener('load', onLoad)
    cleanups.push(() => window.removeEventListener('load', onLoad))
  }

  return () => {
    for (const c of cleanups) c()
  }
}
