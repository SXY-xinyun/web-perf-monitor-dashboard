import type { AlertRecord } from '@perf-monitor/sdk'

interface AlertsPanelProps {
  alerts: AlertRecord[]
}

export function AlertsPanel({ alerts }: AlertsPanelProps) {
  const sorted = [...alerts].sort((a, b) => b.createdAt - a.createdAt)

  return (
    <section className="glass anim-fade-up rounded-lg p-4">
      <div className="mb-4">
        <h2 className="text-sm font-medium">告警中心</h2>
        <p className="mt-0.5 text-xs text-[var(--text-muted)]">
          指标超过配置阈值时自动记录 · 共 {sorted.length} 条
        </p>
      </div>

      {sorted.length === 0 ? (
        <div className="rounded border border-dashed border-[var(--border)] py-12 text-center">
          <p className="text-sm text-[var(--text-muted)]">当前会话暂无超限告警</p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            可在「阈值配置」中调低阈值，或使用演示控件触发 CLS
          </p>
        </div>
      ) : (
        <ul className="space-y-2">
          {sorted.map((a) => (
            <li
              key={a.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded border border-[var(--danger)]/30 bg-[var(--danger)]/10 px-3 py-2.5"
            >
              <div>
                <span className="mono mr-2 text-xs text-[var(--danger)]">{a.metric}</span>
                <span className="text-sm">{a.message}</span>
              </div>
              <time className="mono text-[11px] text-[var(--text-muted)]">
                {new Date(a.createdAt).toLocaleString()}
              </time>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
