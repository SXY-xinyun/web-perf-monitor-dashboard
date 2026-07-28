import { useState } from 'react'
import { PerfMonitor, type Thresholds } from '@perf-monitor/sdk'

export interface AlertConfigProps {
  thresholds: Thresholds
  onSaved?: () => void
  className?: string
}

const FIELDS = [
  { key: 'fcp' as const, label: 'FCP (ms)', step: 50, fallback: 1800 },
  { key: 'lcp' as const, label: 'LCP (ms)', step: 50, fallback: 2500 },
  { key: 'cls' as const, label: 'CLS', step: 0.01, fallback: 0.1 },
  { key: 'tti' as const, label: 'TTI (ms)', step: 50, fallback: 3800 },
  { key: 'fp' as const, label: 'FP (ms)', step: 50, fallback: 1000 },
]

/** Threshold alert configuration panel — persists to IndexedDB via SDK */
export function AlertConfig({ thresholds, onSaved, className = '' }: AlertConfigProps) {
  const [pending, setPending] = useState(false)
  const [status, setStatus] = useState<'idle' | 'ok' | 'err'>('idle')

  // Remount inputs when saved thresholds change (uncontrolled → avoid live snapshot re-renders wiping edits)
  const formKey = [
    thresholds.fp,
    thresholds.fcp,
    thresholds.lcp,
    thresholds.cls,
    thresholds.tti,
  ].join('-')

  return (
    <section
      className={`glass anim-fade-up max-w-lg rounded-lg p-5 ${className}`.trim()}
      data-testid="alert-config"
    >
      <div className="mb-4">
        <h2 className="text-sm font-medium">超阈值告警配置</h2>
        <p className="mt-0.5 text-xs text-[var(--text-muted)]">
          阈值写入 IndexedDB，采集时自动比对并生成告警
        </p>
      </div>

      <form
        key={formKey}
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          const monitor = PerfMonitor.getInstance()
          if (!monitor) {
            setStatus('err')
            return
          }
          const fd = new FormData(e.currentTarget)
          const next: Thresholds = {
            fp: Number(fd.get('fp')),
            fcp: Number(fd.get('fcp')),
            lcp: Number(fd.get('lcp')),
            cls: Number(fd.get('cls')),
            tti: Number(fd.get('tti')),
          }
          setPending(true)
          void monitor
            .setThresholds(next)
            .then(() => {
              setStatus('ok')
              onSaved?.()
            })
            .catch(() => setStatus('err'))
            .finally(() => setPending(false))
        }}
      >
        {FIELDS.map((field) => (
          <label key={field.key} className="block">
            <span className="mono text-xs text-[var(--text-muted)]">{field.label}</span>
            <input
              type="number"
              name={field.key}
              step={field.step}
              min={0}
              defaultValue={thresholds[field.key] ?? field.fallback}
              data-testid={`threshold-input-${field.key}`}
              className="mt-1 w-full rounded border border-[var(--border)] bg-[var(--bg-0)] px-3 py-2 mono text-sm outline-none focus:border-[var(--accent)]"
            />
          </label>
        ))}

        <button
          type="submit"
          disabled={pending}
          className="rounded border border-[var(--accent)] bg-[var(--accent-dim)] px-4 py-2 text-sm text-[var(--accent)] transition-opacity hover:opacity-90 disabled:opacity-50"
          data-testid="alert-config-save"
        >
          {pending ? '保存中…' : '保存阈值'}
        </button>
        {status === 'ok' && <span className="ml-3 text-xs text-[var(--ok)]">已保存</span>}
        {status === 'err' && (
          <span className="ml-3 text-xs text-[var(--danger)]">保存失败</span>
        )}
      </form>
    </section>
  )
}
