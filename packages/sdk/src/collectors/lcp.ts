import type { CoreMetrics } from '../types'
import { observeEntries, supportsEntryType } from './observe'

type LcpCallback = (partial: Partial<CoreMetrics>) => void

/** LargestContentfulPaint may expose renderTime / loadTime depending on browser */
interface LcpEntryLike extends PerformanceEntry {
  renderTime?: number
  loadTime?: number
  size?: number
}

function lcpValue(entry: PerformanceEntry): number {
  const e = entry as LcpEntryLike
  // Prefer renderTime; fall back to loadTime / startTime (Safari / older Chromium)
  const value = e.renderTime || e.loadTime || e.startTime
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

function readBufferedLcp(): number {
  try {
    const entries = performance.getEntriesByType(
      'largest-contentful-paint',
    ) as LcpEntryLike[]
    if (!entries.length) return 0
    return lcpValue(entries[entries.length - 1])
  } catch {
    return 0
  }
}

export function collectLcp(onUpdate: LcpCallback): () => void {
  let last = 0
  let disconnected = false

  const report = (entries: PerformanceEntryList) => {
    if (disconnected) return
    for (const entry of entries) {
      const v = lcpValue(entry)
      if (v > last) last = v
    }
    if (last > 0) onUpdate({ lcp: last })
  }

  // Buffered fallback for browsers that already finalized LCP before observe
  const buffered = readBufferedLcp()
  if (buffered > 0) {
    last = buffered
    onUpdate({ lcp: last })
  }

  if (typeof PerformanceObserver === 'undefined' || !supportsEntryType('largest-contentful-paint')) {
    return () => {
      disconnected = true
    }
  }

  const disconnectObserver = observeEntries('largest-contentful-paint', report)

  const flush = () => {
    if (disconnected) return
    // Final read in case observer missed the last candidate
    const final = readBufferedLcp()
    if (final > last) last = final
    if (last > 0) onUpdate({ lcp: last })
    disconnected = true
    disconnectObserver()
  }

  const onVisibility = () => {
    if (document.visibilityState === 'hidden') flush()
  }

  document.addEventListener('visibilitychange', onVisibility)
  window.addEventListener('pagehide', flush)

  return () => {
    flush()
    document.removeEventListener('visibilitychange', onVisibility)
    window.removeEventListener('pagehide', flush)
  }
}
