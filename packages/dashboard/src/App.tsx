import { useState } from 'react'
import { usePerfMonitor } from './hooks/usePerfMonitor'
import { DashboardLayout } from './components/DashboardLayout'
import { MetricCards } from './components/MetricCards'
import { HistoryLineChart } from './components/HistoryLineChart'
import { WaterfallChart } from './components/WaterfallChart'
import { BandwidthPanel } from './components/BandwidthPanel'
import { AlertsPanel } from './components/AlertsPanel'
import { AlertConfig } from './components/AlertConfig'
import { SessionList } from './components/SessionList'
import { DemoControls } from './components/DemoControls'
import { ReportPanel } from './components/ReportPanel'

export function App() {
  const { ready, snapshot, sessions, thresholds, refresh, reloadState } = usePerfMonitor({
    waitForLoad: true,
    thresholds: { fp: 1000, fcp: 1800, lcp: 2500, cls: 0.1, tti: 3800 },
  })
  const [viewSessionId, setViewSessionId] = useState<string | null>(null)
  const [tab, setTab] = useState<'overview' | 'alerts' | 'settings'>('overview')

  const liveId = snapshot?.id
  const viewingHistorical = viewSessionId != null && viewSessionId !== liveId
  const display =
    viewingHistorical ? sessions.find((s) => s.id === viewSessionId) ?? snapshot : snapshot

  if (!ready || !display) {
    return (
      <div className="flex min-h-screen items-center justify-center text-[var(--text-muted)]">
        <span className="mono text-sm tracking-widest">WAITING FOR LOAD…</span>
      </div>
    )
  }

  return (
    <DashboardLayout
      tab={tab}
      onTabChange={setTab}
      live={!viewingHistorical}
      sessionId={display.id}
      onRefresh={() => void refresh()}
      sidebar={
        <>
          <SessionList
            sessions={sessions}
            currentId={display.id}
            liveId={liveId}
            onSelect={(id) => setViewSessionId(id)}
            onRefresh={() => void refresh()}
          />
          <DemoControls disabled={viewingHistorical} onAfterDemo={() => void reloadState()} />
          <ReportPanel snapshot={display} disabled={viewingHistorical} />
        </>
      }
    >
      {tab === 'overview' && (
        <>
          <MetricCards metrics={display.metrics} thresholds={thresholds} />
          <div className="grid gap-5 xl:grid-cols-2">
            <HistoryLineChart
              samples={display.samples}
              metrics={display.metrics}
              sessions={sessions}
              mode="auto"
            />
            <BandwidthPanel bandwidth={display.bandwidth} resources={display.resources} />
          </div>
          <WaterfallChart resources={display.resources} />
        </>
      )}

      {tab === 'alerts' && <AlertsPanel alerts={display.alerts} />}

      {tab === 'settings' && (
        <AlertConfig thresholds={thresholds} onSaved={() => void reloadState()} />
      )}
    </DashboardLayout>
  )
}
