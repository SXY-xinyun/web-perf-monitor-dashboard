import type { AlertRecord, CoreMetrics, MetricName, Thresholds } from './types'

const DEFAULT_THRESHOLDS: Required<Thresholds> = {
  fp: 1000,
  fcp: 1800,
  lcp: 2500,
  cls: 0.1,
  tti: 3800,
}

export function mergeThresholds(partial?: Thresholds): Required<Thresholds> {
  return { ...DEFAULT_THRESHOLDS, ...partial }
}

export function evaluateAlerts(
  sessionId: string,
  metrics: CoreMetrics,
  thresholds: Required<Thresholds>,
  existing: AlertRecord[],
): AlertRecord[] {
  const checks: Array<{ metric: MetricName; value: number | null; threshold: number; unit: string }> = [
    { metric: 'FP', value: metrics.fp, threshold: thresholds.fp, unit: 'ms' },
    { metric: 'FCP', value: metrics.fcp, threshold: thresholds.fcp, unit: 'ms' },
    { metric: 'LCP', value: metrics.lcp, threshold: thresholds.lcp, unit: 'ms' },
    { metric: 'CLS', value: metrics.cls, threshold: thresholds.cls, unit: '' },
    { metric: 'TTI', value: metrics.tti, threshold: thresholds.tti, unit: 'ms' },
  ]

  const next = [...existing]
  const known = new Set(existing.map((a) => `${a.metric}:${a.threshold}`))

  for (const c of checks) {
    if (c.value == null) continue
    if (c.value <= c.threshold) continue
    const key = `${c.metric}:${c.threshold}`
    if (known.has(key)) continue
    known.add(key)
    const display =
      c.metric === 'CLS' ? c.value.toFixed(3) : `${Math.round(c.value)}${c.unit}`
    const threshDisplay =
      c.metric === 'CLS' ? String(c.threshold) : `${c.threshold}${c.unit}`
    next.push({
      id: `${sessionId}-${c.metric}-${Date.now()}`,
      sessionId,
      metric: c.metric,
      value: c.value,
      threshold: c.threshold,
      message: `${c.metric} 超限：${display} > ${threshDisplay}`,
      createdAt: Date.now(),
    })
  }

  return next
}

export { DEFAULT_THRESHOLDS }
