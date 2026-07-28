import type { CoreMetrics } from '../types'
import { observeEntries, supportsEntryType } from './observe'

type PaintCallback = (partial: Partial<CoreMetrics>) => void

export function collectPaint(onUpdate: PaintCallback): () => void {
  const apply = (entries: PerformanceEntryList) => {
    const patch: Partial<CoreMetrics> = {}
    for (const entry of entries) {
      if (entry.name === 'first-paint') patch.fp = entry.startTime
      if (entry.name === 'first-contentful-paint') patch.fcp = entry.startTime
    }
    if (Object.keys(patch).length) onUpdate(patch)
  }

  try {
    apply(performance.getEntriesByType('paint'))
  } catch {
    /* ignore */
  }

  if (!supportsEntryType('paint')) return () => {}

  return observeEntries('paint', apply)
}
