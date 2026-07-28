import type { BandwidthInfo, ResourceTimingEntry } from '@perf-monitor/sdk'

interface BandwidthPanelProps {
  bandwidth: BandwidthInfo
  resources: ResourceTimingEntry[]
}

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / (1024 * 1024)).toFixed(2)} MB`
}

export function BandwidthPanel({ bandwidth, resources }: BandwidthPanelProps) {
  const totalTransfer = resources.reduce((s, r) => s + (r.transferSize || 0), 0)
  const totalEncoded = resources.reduce((s, r) => s + (r.encodedBodySize || 0), 0)

  const rows: Array<{ label: string; value: string }> = [
    {
      label: '网络类型',
      value: bandwidth.effectiveType?.toUpperCase() ?? '未知',
    },
    {
      label: '下行带宽',
      value:
        bandwidth.downlink != null
          ? `${bandwidth.downlink} Mbps`
          : bandwidth.estimatedMbps != null
            ? `~${bandwidth.estimatedMbps.toFixed(2)} Mbps (估)`
            : '—',
    },
    {
      label: 'RTT',
      value: bandwidth.rtt != null ? `${bandwidth.rtt} ms` : '—',
    },
    {
      label: '省流模式',
      value: bandwidth.saveData == null ? '—' : bandwidth.saveData ? '开启' : '关闭',
    },
    { label: '传输体积', value: formatBytes(totalTransfer) },
    { label: '编码体积', value: formatBytes(totalEncoded) },
    { label: '资源数量', value: String(resources.length) },
  ]

  return (
    <section className="glass anim-fade-up rounded-lg p-4" style={{ animationDelay: '140ms' }}>
      <div className="mb-3">
        <h2 className="text-sm font-medium">带宽与网络</h2>
        <p className="mt-0.5 text-xs text-[var(--text-muted)]">
          Network Information API + 资源传输估算
        </p>
      </div>
      <dl className="grid grid-cols-2 gap-3">
        {rows.map((r) => (
          <div key={r.label} className="rounded border border-[var(--border)] bg-[var(--bg-0)]/50 px-3 py-2">
            <dt className="text-[11px] text-[var(--text-muted)]">{r.label}</dt>
            <dd className="mono mt-1 text-sm tabular-nums">{r.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
