import { useMemo, useState } from 'react'
import type { ResourceTimingEntry } from '@perf-monitor/sdk'

export interface WaterfallChartProps {
  resources: ResourceTimingEntry[]
  /** Max rows to render. Default 80. */
  maxRows?: number
  title?: string
  className?: string
}

/** Color map by Resource Timing initiatorType */
export const RESOURCE_TYPE_COLORS: Record<string, string> = {
  script: '#3d9b8f',
  link: '#6b8cae',
  css: '#6b8cae',
  img: '#c4a35a',
  image: '#c4a35a',
  fetch: '#c45c4a',
  xmlhttprequest: '#c45c4a',
  other: '#8b98a5',
}

export function resourceTypeColor(type: string): string {
  return RESOURCE_TYPE_COLORS[type.toLowerCase()] ?? RESOURCE_TYPE_COLORS.other
}

function shortName(url: string): string {
  try {
    const u = new URL(url, location.origin)
    const path = u.pathname.split('/').filter(Boolean).pop() || u.hostname
    return path.length > 36 ? `${path.slice(0, 34)}…` : path
  } catch {
    return url.slice(0, 36)
  }
}

/**
 * Resource Timing waterfall: horizontal bars on a shared time axis,
 * colored by initiatorType (script / css / img / fetch …).
 */
export function WaterfallChart({
  resources,
  maxRows = 80,
  title = '资源加载瀑布图',
  className = '',
}: WaterfallChartProps) {
  const [filter, setFilter] = useState('all')

  const filtered = useMemo(() => {
    const list =
      filter === 'all'
        ? resources
        : resources.filter((r) => r.initiatorType.toLowerCase() === filter)
    return [...list].sort((a, b) => a.startTime - b.startTime).slice(0, maxRows)
  }, [resources, filter, maxRows])

  const maxEnd = Math.max(
    1,
    ...filtered.map((r) => r.startTime + Math.max(r.duration, 1)),
  )

  const types = useMemo(() => {
    const set = new Set(resources.map((r) => r.initiatorType || 'other'))
    return ['all', ...Array.from(set).sort()]
  }, [resources])

  return (
    <section
      className={`glass anim-fade-up rounded-lg p-4 ${className}`.trim()}
      style={{ animationDelay: '160ms' }}
      data-testid="waterfall-chart"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-medium">{title}</h2>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            横向时间轴柱状图 · 按资源类型配色 · 显示 {filtered.length} 条
          </p>
        </div>
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="rounded border border-[var(--border)] bg-[var(--bg-1)] px-2 py-1 text-xs text-[var(--text)] outline-none"
        >
          {types.map((t) => (
            <option key={t} value={t}>
              {t === 'all' ? '全部类型' : t}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <p className="py-10 text-center text-sm text-[var(--text-muted)]">暂无资源计时数据</p>
      ) : (
        <div className="max-h-[420px] overflow-auto">
          <div className="min-w-[640px] space-y-1">
            {filtered.map((r) => {
              const left = (r.startTime / maxEnd) * 100
              const width = Math.max((Math.max(r.duration, 0.5) / maxEnd) * 100, 0.4)
              const color = resourceTypeColor(r.initiatorType)
              return (
                <div
                  key={r.id}
                  className="grid grid-cols-[180px_1fr_72px] items-center gap-2 text-xs"
                >
                  <div className="truncate mono text-[var(--text-muted)]" title={r.name}>
                    <span
                      className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full"
                      style={{ background: color }}
                    />
                    {shortName(r.name)}
                  </div>
                  <div className="relative h-5 rounded bg-[var(--bg-0)]">
                    <div
                      className="absolute top-0.5 bottom-0.5 rounded-sm opacity-90"
                      style={{
                        left: `${left}%`,
                        width: `${width}%`,
                        background: color,
                      }}
                      title={`${r.initiatorType} · ${Math.round(r.startTime)} → +${Math.round(r.duration)} ms`}
                    />
                  </div>
                  <div className="mono text-right text-[var(--text-muted)]">
                    {Math.round(r.duration)} ms
                  </div>
                </div>
              )
            })}
          </div>
          <div className="mt-3 flex flex-wrap gap-3 border-t border-[var(--border)] pt-3 text-[11px] text-[var(--text-muted)]">
            {Object.entries(RESOURCE_TYPE_COLORS)
              .filter(([k]) => !['image', 'css', 'xmlhttprequest'].includes(k))
              .map(([k, c]) => (
                <span key={k} className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-sm" style={{ background: c }} />
                  {k}
                </span>
              ))}
            <span className="mono ml-auto">时间轴 0 – {Math.round(maxEnd)} ms</span>
          </div>
        </div>
      )}
    </section>
  )
}
