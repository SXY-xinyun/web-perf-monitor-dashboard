import type { CoreMetrics, Thresholds } from '@perf-monitor/sdk'
import { MetricCard } from './MetricCard'

interface MetricCardsProps {
  metrics: CoreMetrics
  thresholds: Thresholds
}

const CARDS: Array<{
  key: keyof CoreMetrics
  label: string
  desc: string
  thresholdKey: keyof Thresholds
  unitless?: boolean
}> = [
  { key: 'fcp', label: 'FCP', desc: 'First Contentful Paint', thresholdKey: 'fcp' },
  { key: 'lcp', label: 'LCP', desc: 'Largest Contentful Paint', thresholdKey: 'lcp' },
  { key: 'cls', label: 'CLS', desc: 'Cumulative Layout Shift', thresholdKey: 'cls', unitless: true },
  { key: 'tti', label: 'TTI', desc: 'Time to Interactive', thresholdKey: 'tti' },
  { key: 'fp', label: 'FP', desc: 'First Paint', thresholdKey: 'fp' },
]

export function MetricCards({ metrics, thresholds }: MetricCardsProps) {
  return (
    <section
      className="anim-fade-up grid gap-3 sm:grid-cols-2 xl:grid-cols-5"
      style={{ animationDelay: '80ms' }}
      data-testid="metric-cards"
    >
      {CARDS.map((c, i) => (
        <div key={c.key} data-testid={`metric-card-${c.key}`}>
          <MetricCard
            label={c.label}
            description={c.desc}
            value={metrics[c.key]}
            threshold={thresholds[c.thresholdKey]}
            unitless={c.unitless}
            animationDelayMs={100 + i * 40}
            className="anim-fade-up"
          />
        </div>
      ))}
    </section>
  )
}
