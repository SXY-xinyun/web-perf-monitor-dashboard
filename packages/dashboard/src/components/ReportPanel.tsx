import type { SessionSnapshot } from '@perf-monitor/sdk'
import { useReportPerf } from '../hooks/useReportPerf'

interface ReportPanelProps {
  snapshot: SessionSnapshot
  disabled?: boolean
}

/** Manual / auto-ish report control using TanStack Query mutation */
export function ReportPanel({ snapshot, disabled }: ReportPanelProps) {
  const report = useReportPerf()

  return (
    <section className="glass rounded-lg p-3" data-testid="report-panel">
      <h2 className="mb-2 text-xs font-medium tracking-wide text-[var(--text-muted)] uppercase">
        数据上报
      </h2>
      <p className="mb-3 text-[11px] leading-relaxed text-[var(--text-muted)]">
        TanStack Query 封装的模拟后端埋点（本地延迟 + 偶发失败）
      </p>
      <button
        type="button"
        disabled={disabled || report.isPending}
        data-testid="report-btn"
        onClick={() => report.mutate(snapshot)}
        className="w-full rounded border border-[var(--border)] bg-[var(--bg-0)] px-2 py-1.5 text-xs hover:border-[var(--accent)] disabled:opacity-40"
      >
        {report.isPending ? '上报中…' : '上报当前性能数据'}
      </button>

      {report.isSuccess && (
        <p className="mono mt-2 text-[11px] text-[var(--ok)]" data-testid="report-ok">
          已上报 · {report.data.reportId}
        </p>
      )}
      {report.isError && (
        <p className="mono mt-2 text-[11px] text-[var(--danger)]" data-testid="report-err">
          {report.error.message}
          <button
            type="button"
            className="ml-2 underline"
            onClick={() => report.mutate(snapshot)}
          >
            重试
          </button>
        </p>
      )}
    </section>
  )
}
