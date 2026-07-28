import type { ResourceTimingEntry } from '../types'
import { observeEntries, supportsEntryType } from './observe'

type ResourceCallback = (entries: ResourceTimingEntry[]) => void

/** Skip non-http(s) / extension / opaque junk URLs */
const INVALID_URL_RE =
  /^(data:|blob:|about:|chrome-extension:|moz-extension:|safari-extension:|filesystem:)/i

/** Drop abnormally long loads (e.g. hung third-party beacons) from the waterfall */
const MAX_DURATION_MS = 30_000

/** Cap how many resource entries we keep in memory */
const MAX_ENTRIES = 200

export interface ResourceCollectOptions {
  maxDurationMs?: number
  maxEntries?: number
  /** When true, drop cross-origin resources whose duration exceeds maxDurationMs (default true) */
  filterLongThirdParty?: boolean
}

function isSameOrigin(url: string): boolean {
  try {
    return new URL(url, location.href).origin === location.origin
  } catch {
    return false
  }
}

export function isValidResource(entry: PerformanceResourceTiming): boolean {
  if (!entry.name || typeof entry.name !== 'string') return false
  if (INVALID_URL_RE.test(entry.name)) return false

  // Timing must be finite and ordered
  if (!Number.isFinite(entry.startTime) || entry.startTime < 0) return false
  if (!Number.isFinite(entry.duration) || entry.duration < 0) return false
  if (!Number.isFinite(entry.responseEnd) || entry.responseEnd < entry.startTime) return false

  // Incomplete / aborted: no response yet and zero duration
  if (entry.responseEnd === 0 && entry.duration === 0 && entry.transferSize === 0) {
    // Keep in-flight only briefly — skip clearly unfinished with no size
    if (entry.fetchStart === 0 && entry.startTime === 0) return false
  }

  return true
}

export function shouldKeepResource(
  entry: PerformanceResourceTiming,
  options: Required<Pick<ResourceCollectOptions, 'maxDurationMs' | 'filterLongThirdParty'>>,
): boolean {
  if (!isValidResource(entry)) return false

  if (entry.duration > options.maxDurationMs) {
    // Always drop extreme durations; for third-party also drop above threshold
    if (options.filterLongThirdParty && !isSameOrigin(entry.name)) return false
    if (entry.duration > options.maxDurationMs * 2) return false
  }

  return true
}

function mapEntry(entry: PerformanceResourceTiming): ResourceTimingEntry {
  return {
    id: `${entry.name}-${entry.startTime}-${entry.responseEnd}`,
    name: entry.name,
    initiatorType: entry.initiatorType || 'other',
    startTime: entry.startTime,
    duration: entry.duration,
    transferSize: entry.transferSize ?? 0,
    encodedBodySize: entry.encodedBodySize ?? 0,
    decodedBodySize: entry.decodedBodySize ?? 0,
    responseEnd: entry.responseEnd,
  }
}

export function collectResources(
  onUpdate: ResourceCallback,
  options: ResourceCollectOptions = {},
): () => void {
  const maxDurationMs = options.maxDurationMs ?? MAX_DURATION_MS
  const maxEntries = options.maxEntries ?? MAX_ENTRIES
  const filterLongThirdParty = options.filterLongThirdParty ?? true
  const filterOpts = { maxDurationMs, filterLongThirdParty }

  const seen = new Set<string>()
  const buffer: ResourceTimingEntry[] = []

  const ingest = (list: PerformanceEntryList) => {
    let changed = false
    for (const raw of list) {
      const timing = raw as PerformanceResourceTiming
      if (!shouldKeepResource(timing, filterOpts)) continue
      const entry = mapEntry(timing)
      if (seen.has(entry.id)) continue
      seen.add(entry.id)
      buffer.push(entry)
      changed = true
    }
    if (!changed) return
    // Keep newest window if over cap
    if (buffer.length > maxEntries) {
      buffer.splice(0, buffer.length - maxEntries)
    }
    onUpdate([...buffer])
  }

  try {
    ingest(performance.getEntriesByType('resource'))
  } catch {
    /* ignore */
  }

  if (typeof PerformanceObserver === 'undefined' || !supportsEntryType('resource')) {
    return () => {}
  }

  return observeEntries('resource', ingest)
}
