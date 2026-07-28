type Tab = 'overview' | 'alerts' | 'settings'

interface HeaderProps {
  tab: Tab
  onTabChange: (t: Tab) => void
  live: boolean
  sessionId: string
  onRefresh?: () => void
}

const tabs: Array<{ id: Tab; label: string }> = [
  { id: 'overview', label: '概览' },
  { id: 'alerts', label: '告警' },
  { id: 'settings', label: '阈值配置' },
]

export function Header({ tab, onTabChange, live, sessionId, onRefresh }: HeaderProps) {
  return (
    <header className="anim-fade-up flex flex-col gap-4 border-b border-[var(--border)] pb-5 md:flex-row md:items-end md:justify-between">
      <div>
        <p className="mono text-[11px] tracking-[0.2em] text-[var(--accent)] uppercase">
          Web Performance API
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight md:text-3xl">
          Perf Monitor
        </h1>
        <p className="mt-1 max-w-xl text-sm text-[var(--text-muted)]">
          采集 FP / FCP / LCP / CLS，带宽与资源瀑布可视化，数据本地持久化
        </p>
      </div>

      <div className="flex flex-col items-start gap-3 md:items-end">
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded border px-2 py-1 text-xs mono ${
              live
                ? 'anim-live border-[var(--accent)] bg-[var(--accent-dim)] text-[var(--accent)]'
                : 'border-[var(--border)] text-[var(--text-muted)]'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${live ? 'bg-[var(--accent)]' : 'bg-[var(--text-muted)]'}`}
            />
            {live ? 'LIVE' : 'HISTORY'}
          </span>
          <span className="mono text-[11px] text-[var(--text-muted)]">
            {sessionId.slice(0, 12)}…
          </span>
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              className="rounded border border-[var(--border)] px-2 py-1 text-[11px] text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
              data-testid="refresh-btn"
            >
              刷新
            </button>
          )}
        </div>

        <nav className="flex gap-1 rounded border border-[var(--border)] bg-[var(--bg-1)] p-1">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onTabChange(t.id)}
              className={`rounded px-3 py-1.5 text-sm transition-colors ${
                tab === t.id
                  ? 'bg-[var(--bg-2)] text-[var(--text)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </div>
    </header>
  )
}
