import type { CoreMetrics } from '../types'
import { observeEntries, supportsEntryType } from './observe'

type ClsCallback = (partial: Partial<CoreMetrics>) => void

interface LayoutShiftLike extends PerformanceEntry {
  value: number
  hadRecentInput: boolean
}

function isLayoutShift(entry: PerformanceEntry): entry is LayoutShiftLike {
  return (
    entry.entryType === 'layout-shift' &&
    typeof (entry as LayoutShiftLike).value === 'number'
  )
}

/**
 * Session-window CLS (web-vitals style): ignore hadRecentInput,
 * accumulate within 1s gaps / 5s max window.
 */
export function collectCls(onUpdate: ClsCallback): () => void {
  let cls = 0
  let sessionValue = 0
  let sessionEntries: LayoutShiftLike[] = []

  const apply = (entries: PerformanceEntryList) => {
    for (const entry of entries) {
      if (!isLayoutShift(entry)) continue
      if (entry.hadRecentInput) continue

      const first = sessionEntries[0]
      const last = sessionEntries[sessionEntries.length - 1]
      if (
        sessionValue > 0 &&
        entry.startTime - (last?.startTime ?? 0) < 1000 &&
        entry.startTime - (first?.startTime ?? 0) < 5000
      ) {
        sessionValue += entry.value
        sessionEntries.push(entry)
      } else {
        sessionValue = entry.value
        sessionEntries = [entry]
      }

      if (sessionValue > cls) {
        cls = sessionValue
        onUpdate({ cls })
      }
    }
  }

  // Process already-buffered shifts when supported
  try {
    apply(performance.getEntriesByType('layout-shift'))
  } catch {
    /* some browsers throw or return empty */
  }

  if (typeof PerformanceObserver === 'undefined' || !supportsEntryType('layout-shift')) {
    return () => {}
  }

  // observeEntries uses the SAME callback for both buffered and entryTypes fallback
  // (previous bug: fallback registered an empty callback → CLS never updated)
  return observeEntries('layout-shift', apply)
}
