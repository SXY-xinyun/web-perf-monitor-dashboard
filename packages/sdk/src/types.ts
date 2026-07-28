/** Shared types for the performance monitoring SDK */

export type MetricName = 'FP' | 'FCP' | 'LCP' | 'CLS' | 'TTI'

export interface Thresholds {
  fp?: number
  fcp?: number
  lcp?: number
  cls?: number
  tti?: number
}

export interface PerfMonitorOptions {
  /** Sampling rate 0–1. Default 1. */
  sampleRate?: number
  /** Alert thresholds (ms for paint metrics, unitless for CLS) */
  thresholds?: Thresholds
  /** IndexedDB database name */
  dbName?: string
  /** Auto-persist snapshots. Default true. */
  autoPersist?: boolean
}

export interface CoreMetrics {
  fp: number | null
  fcp: number | null
  lcp: number | null
  cls: number | null
  tti: number | null
}

export interface BandwidthInfo {
  effectiveType: string | null
  downlink: number | null
  rtt: number | null
  saveData: boolean | null
  /** Estimated Mbps from resource transferSize / duration when Network Information API unavailable */
  estimatedMbps: number | null
}

export interface ResourceTimingEntry {
  id: string
  name: string
  initiatorType: string
  startTime: number
  duration: number
  transferSize: number
  encodedBodySize: number
  decodedBodySize: number
  responseEnd: number
}

export interface AlertRecord {
  id: string
  sessionId: string
  metric: MetricName
  value: number
  threshold: number
  message: string
  createdAt: number
}

export interface MetricSample {
  timestamp: number
  metrics: CoreMetrics
}

export interface SessionSnapshot {
  id: string
  url: string
  userAgent: string
  createdAt: number
  updatedAt: number
  metrics: CoreMetrics
  samples: MetricSample[]
  resources: ResourceTimingEntry[]
  bandwidth: BandwidthInfo
  alerts: AlertRecord[]
}

export type SnapshotListener = (snapshot: SessionSnapshot) => void
