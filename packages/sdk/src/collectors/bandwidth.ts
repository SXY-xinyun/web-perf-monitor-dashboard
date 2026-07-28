import type { BandwidthInfo, ResourceTimingEntry } from '../types'

interface NetworkInformation {
  effectiveType?: string
  downlink?: number
  rtt?: number
  saveData?: boolean
  addEventListener?: (type: string, listener: () => void) => void
  removeEventListener?: (type: string, listener: () => void) => void
}

function estimateFromResources(resources: ResourceTimingEntry[]): number | null {
  let bytes = 0
  let ms = 0
  for (const r of resources) {
    if (r.transferSize > 0 && r.duration > 0) {
      bytes += r.transferSize
      ms += r.duration
    }
  }
  if (ms <= 0 || bytes <= 0) return null
  // Mbps
  return (bytes * 8) / (ms / 1000) / 1_000_000
}

export function readBandwidth(resources: ResourceTimingEntry[] = []): BandwidthInfo {
  const conn = (navigator as Navigator & { connection?: NetworkInformation }).connection
  const estimated = estimateFromResources(resources)
  return {
    effectiveType: conn?.effectiveType ?? null,
    downlink: conn?.downlink ?? null,
    rtt: conn?.rtt ?? null,
    saveData: conn?.saveData ?? null,
    estimatedMbps: conn?.downlink ?? estimated,
  }
}

export function collectBandwidth(
  getResources: () => ResourceTimingEntry[],
  onUpdate: (info: BandwidthInfo) => void,
): () => void {
  const emit = () => onUpdate(readBandwidth(getResources()))
  emit()

  const conn = (navigator as Navigator & { connection?: NetworkInformation }).connection
  if (conn?.addEventListener) {
    conn.addEventListener('change', emit)
  }

  const timer = window.setInterval(emit, 3000)

  return () => {
    window.clearInterval(timer)
    if (conn?.removeEventListener) {
      conn.removeEventListener('change', emit)
    }
  }
}
