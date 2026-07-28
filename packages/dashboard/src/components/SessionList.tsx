import type { SessionSnapshot } from '@perf-monitor/sdk'

interface SessionListProps {
  sessions: SessionSnapshot[]
  currentId: string
  liveId?: string
  onSelect: (id: string | null) => void
  onRefresh: () => void
}

export function SessionList({
  sessions,
  currentId,
  liveId,
  onSelect,
  onRefresh,
}: SessionListProps) {
  return (
    <section className="glass rounded-lg p-3">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-xs font-medium tracking-wide text-[var(--text-muted)] uppercase">
          会话
        </h2>
        <button
          type="button"
          onClick={onRefresh}
          className="text-[11px] text-[var(--accent)] hover:underline"
        >
          刷新
        </button>
      </div>
      <ul className="max-h-64 space-y-1 overflow-auto">
        {liveId && (
          <li>
            <button
              type="button"
              onClick={() => onSelect(null)}
              className={`w-full rounded px-2 py-1.5 text-left text-xs transition-colors ${
                currentId === liveId
                  ? 'bg-[var(--accent-dim)] text-[var(--accent)]'
                  : 'text-[var(--text-muted)] hover:bg-[var(--bg-2)]'
              }`}
            >
              <span className="mono">● 当前实时</span>
            </button>
          </li>
        )}
        {sessions.map((s) => (
          <li key={s.id}>
            <button
              type="button"
              onClick={() => onSelect(s.id)}
              className={`w-full rounded px-2 py-1.5 text-left text-xs transition-colors ${
                currentId === s.id
                  ? 'bg-[var(--accent-dim)] text-[var(--accent)]'
                  : 'text-[var(--text-muted)] hover:bg-[var(--bg-2)]'
              }`}
            >
              <div className="mono truncate">{s.id.slice(0, 14)}…</div>
              <div className="mt-0.5 text-[10px] opacity-70">
                {new Date(s.createdAt).toLocaleString()}
              </div>
            </button>
          </li>
        ))}
        {sessions.length === 0 && (
          <li className="px-2 py-3 text-[11px] text-[var(--text-muted)]">暂无历史会话</li>
        )}
      </ul>
    </section>
  )
}
