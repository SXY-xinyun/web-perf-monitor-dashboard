import { useMemo } from 'react'
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { CoreMetrics, MetricSample, SessionSnapshot } from '@perf-monitor/sdk'

export interface HistoryLineChartProps {
  /** In-session samples (live trend) */
  samples?: MetricSample[]
  /** Fallback single-point metrics when samples empty */
  metrics?: CoreMetrics
  /** Cross-session history (IndexedDB sessions) */
  sessions?: SessionSnapshot[]
  /** Which series mode to emphasize */
  mode?: 'session' | 'history' | 'auto'
  title?: string
  className?: string
}

type Row = {
  label: string
  FP: number | null
  FCP: number | null
  LCP: number | null
  CLS: number | null
}

function fromSamples(samples: MetricSample[], metrics?: CoreMetrics): Row[] {
  if (samples.length > 0) {
    return samples.map((s, i) => ({
      label: String(i + 1),
      FP: s.metrics.fp != null ? Math.round(s.metrics.fp) : null,
      FCP: s.metrics.fcp != null ? Math.round(s.metrics.fcp) : null,
      LCP: s.metrics.lcp != null ? Math.round(s.metrics.lcp) : null,
      CLS: s.metrics.cls != null ? Number(s.metrics.cls.toFixed(3)) : null,
    }))
  }
  if (!metrics) return []
  return [
    {
      label: '1',
      FP: metrics.fp != null ? Math.round(metrics.fp) : null,
      FCP: metrics.fcp != null ? Math.round(metrics.fcp) : null,
      LCP: metrics.lcp != null ? Math.round(metrics.lcp) : null,
      CLS: metrics.cls != null ? Number(metrics.cls.toFixed(3)) : null,
    },
  ]
}

function fromSessions(sessions: SessionSnapshot[]): Row[] {
  // Oldest → newest for a readable left-to-right history
  const ordered = [...sessions].sort((a, b) => a.createdAt - b.createdAt)
  return ordered.map((s) => ({
    label: new Date(s.createdAt).toLocaleString(undefined, {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }),
    FP: s.metrics.fp != null ? Math.round(s.metrics.fp) : null,
    FCP: s.metrics.fcp != null ? Math.round(s.metrics.fcp) : null,
    LCP: s.metrics.lcp != null ? Math.round(s.metrics.lcp) : null,
    CLS: s.metrics.cls != null ? Number(s.metrics.cls.toFixed(3)) : null,
  }))
}

/**
 * Historical metrics line chart (Recharts LineChart).
 * - session mode: samples within current session
 * - history mode: one point per persisted session
 * - auto: prefer history when ≥2 sessions, else session samples
 */
export function HistoryLineChart({
  samples = [],
  metrics,
  sessions = [],
  mode = 'auto',
  title,
  className = '',
}: HistoryLineChartProps) {
  const resolved = useMemo(() => {
    if (mode === 'history') return { data: fromSessions(sessions), kind: 'history' as const }
    if (mode === 'session') {
      return { data: fromSamples(samples, metrics), kind: 'session' as const }
    }
    if (sessions.length >= 2) {
      return { data: fromSessions(sessions), kind: 'history' as const }
    }
    return { data: fromSamples(samples, metrics), kind: 'session' as const }
  }, [mode, samples, metrics, sessions])

  const heading =
    title ??
    (resolved.kind === 'history' ? '历史会话指标折线' : '会话内指标折线')

  return (
    <section
      className={`glass anim-fade-up rounded-lg p-4 ${className}`.trim()}
      style={{ animationDelay: '120ms' }}
    >
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h2 className="text-sm font-medium">{heading}</h2>
        <span className="mono text-[11px] text-[var(--text-muted)]">
          {resolved.kind === 'history' ? '按会话' : '按采样点'} · ms
        </span>
      </div>
      <div className="h-56">
        {resolved.data.length === 0 ? (
          <p className="flex h-full items-center justify-center text-sm text-[var(--text-muted)]">
            暂无历史数据
          </p>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={resolved.data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid stroke="rgba(148,163,184,0.1)" strokeDasharray="3 3" />
              <XAxis
                dataKey="label"
                tick={{ fill: '#8b98a5', fontSize: 10 }}
                axisLine={{ stroke: 'rgba(148,163,184,0.2)' }}
                tickLine={false}
                interval="preserveStartEnd"
              />
              <YAxis
                tick={{ fill: '#8b98a5', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={40}
              />
              <Tooltip
                contentStyle={{
                  background: '#12161a',
                  border: '1px solid rgba(148,163,184,0.2)',
                  borderRadius: 6,
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line
                type="monotone"
                dataKey="FP"
                stroke="#6b8cae"
                strokeWidth={1.5}
                dot={false}
                connectNulls
              />
              <Line
                type="monotone"
                dataKey="FCP"
                stroke="#3d9b8f"
                strokeWidth={1.75}
                dot={false}
                connectNulls
              />
              <Line
                type="monotone"
                dataKey="LCP"
                stroke="#c4a35a"
                strokeWidth={1.75}
                dot={false}
                connectNulls
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  )
}
