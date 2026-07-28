import type { CSSProperties } from 'react'

export type MetricStatus = 'ok' | 'warn' | 'danger' | 'idle'

export interface MetricCardProps {
  /** Short code, e.g. FCP / LCP */
  label: string
  /** Human-readable name */
  description?: string
  /** Raw metric value (ms or CLS unitless) */
  value: number | null
  /** Alert threshold; null skips status comparison */
  threshold?: number | null
  /** Treat value as CLS (3 decimals, no ms unit) */
  unitless?: boolean
  /** Optional stagger for enter animation */
  animationDelayMs?: number
  className?: string
  style?: CSSProperties
}

const STATUS_COLOR: Record<MetricStatus, string> = {
  ok: 'var(--ok)',
  warn: 'var(--warn)',
  danger: 'var(--danger)',
  idle: 'var(--text-muted)',
}

const STATUS_LABEL: Record<MetricStatus, string> = {
  ok: 'OK',
  warn: 'WARN',
  danger: 'ALERT',
  idle: 'PENDING',
}

export function metricStatus(value: number | null, threshold?: number | null): MetricStatus {
  if (value == null || threshold == null) return 'idle'
  if (value <= threshold * 0.8) return 'ok'
  if (value <= threshold) return 'warn'
  return 'danger'
}

export function formatMetricValue(value: number | null, unitless = false): string {
  if (value == null) return '—'
  if (unitless) return value.toFixed(3)
  return `${Math.round(value)} ms`
}

export function formatThreshold(threshold: number | null | undefined, unitless = false): string {
  if (threshold == null) return '—'
  return unitless ? String(threshold) : `${threshold} ms`
}

/** Single core Web Vitals / paint metric card */
export function MetricCard({
  label,
  description,
  value,
  threshold,
  unitless = false,
  animationDelayMs,
  className = '',
  style,
}: MetricCardProps) {
  const status = metricStatus(value, threshold)
  const color = STATUS_COLOR[status]

  return (
    <article
      className={`glass rounded-lg p-4 ${className}`.trim()}
      data-status={status}
      data-value={value == null ? '' : String(value)}
      style={{
        ...(animationDelayMs != null ? { animationDelay: `${animationDelayMs}ms` } : null),
        ...style,
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="mono text-xs tracking-wider text-[var(--text-muted)]">{label}</p>
          {description ? (
            <p className="mt-0.5 truncate text-[11px] text-[var(--text-muted)]" title={description}>
              {description}
            </p>
          ) : null}
        </div>
        <span className="mono shrink-0 text-[10px] uppercase tracking-wider" style={{ color }}>
          {STATUS_LABEL[status]}
        </span>
      </div>

      <p className="mono mt-3 text-2xl font-semibold tabular-nums" style={{ color }}>
        {formatMetricValue(value, unitless)}
      </p>

      <p className="mono mt-2 text-[11px] text-[var(--text-muted)]">
        阈值 ≤ {formatThreshold(threshold, unitless)}
      </p>
    </article>
  )
}
