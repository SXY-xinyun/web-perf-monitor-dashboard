/** Shared helpers for PerformanceObserver with safe observe + teardown */

export function supportsEntryType(type: string): boolean {
  try {
    const supported = PerformanceObserver.supportedEntryTypes
    return Array.isArray(supported) ? supported.includes(type) : true
  } catch {
    return true
  }
}

/**
 * Observe an entry type with buffered preference, falling back to entryTypes.
 * Always returns a disconnect function (no-op if observe failed).
 */
export function observeEntries(
  type: string,
  callback: (entries: PerformanceEntryList) => void,
): () => void {
  if (typeof PerformanceObserver === 'undefined') return () => {}
  if (!supportsEntryType(type)) return () => {}

  let observer: PerformanceObserver | null = null

  try {
    observer = new PerformanceObserver((list) => callback(list.getEntries()))
    observer.observe({ type, buffered: true })
  } catch {
    try {
      observer = new PerformanceObserver((list) => callback(list.getEntries()))
      observer.observe({ entryTypes: [type] })
    } catch {
      observer = null
    }
  }

  return () => {
    try {
      observer?.disconnect()
    } catch {
      /* ignore */
    }
    observer = null
  }
}
