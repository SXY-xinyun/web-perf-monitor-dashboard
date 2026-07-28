import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { PerfMonitor, type SessionSnapshot, type Thresholds } from '@perf-monitor/sdk'
import { perfStore } from '../store/perfStore'

export interface UsePerfMonitorOptions {
  thresholds?: Thresholds
  /** Wait for window `load` before starting collectors. Default true. */
  waitForLoad?: boolean
}

export interface UsePerfMonitorResult {
  ready: boolean
  snapshot: SessionSnapshot | null
  sessions: SessionSnapshot[]
  thresholds: Thresholds
  /** Re-capture a new session from Performance API (new round). */
  refresh: () => Promise<void>
  /** Re-read snapshot / sessions / thresholds without starting a new session. */
  reloadState: () => Promise<void>
  refreshAfterLoad: () => Promise<void>
}

function whenDocumentLoaded(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve()
  if (document.readyState === 'complete') return Promise.resolve()
  return new Promise((resolve) => {
    const onLoad = () => {
      window.removeEventListener('load', onLoad)
      resolve()
    }
    window.addEventListener('load', onLoad)
  })
}

export function usePerfMonitor(options: UsePerfMonitorOptions = {}): UsePerfMonitorResult {
  const { thresholds, waitForLoad = true } = options
  const [bootError, setBootError] = useState<string | null>(null)
  const monitorRef = useRef<PerfMonitor | null>(null)
  const thresholdsRef = useRef(thresholds)
  thresholdsRef.current = thresholds

  const state = useSyncExternalStore(perfStore.subscribe, perfStore.getState, perfStore.getState)

  useEffect(() => {
    let cancelled = false
    let monitor: PerfMonitor | null = null

    const start = async () => {
      try {
        if (waitForLoad) await whenDocumentLoaded()
        if (cancelled) return

        monitor = PerfMonitor.init({
          sampleRate: 1,
          thresholds: thresholdsRef.current ?? {
            fp: 1000,
            fcp: 1800,
            lcp: 2500,
            cls: 0.1,
            tti: 3800,
          },
        })
        monitorRef.current = monitor
        perfStore.attach(monitor)

        // Expose for e2e / manual debug
        ;(window as unknown as { __PERF_MONITOR__?: PerfMonitor }).__PERF_MONITOR__ = monitor

        if (waitForLoad) {
          await Promise.resolve()
          if (!cancelled) perfStore.refreshSnapshot()
          void perfStore.refreshSessions(monitor)
          void perfStore.refreshThresholds(monitor)
        }
      } catch (err) {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : 'init failed'
          setBootError(msg)
          console.error('[usePerfMonitor] bootstrap failed', err)
        }
      }
    }

    void start()

    return () => {
      cancelled = true
      perfStore.detach()
      monitor?.stop()
      monitorRef.current = null
      delete (window as unknown as { __PERF_MONITOR__?: PerfMonitor }).__PERF_MONITOR__
    }
  }, [waitForLoad])

  const reloadState = useCallback(async () => {
    const m = monitorRef.current ?? PerfMonitor.getInstance()
    if (!m) return
    perfStore.refreshSnapshot()
    await perfStore.refreshSessions(m)
    await perfStore.refreshThresholds(m)
  }, [])

  const refresh = useCallback(async () => {
    const m = monitorRef.current ?? PerfMonitor.getInstance()
    if (!m) return
    await m.recapture()
    await reloadState()
  }, [reloadState])

  const refreshAfterLoad = useCallback(async () => {
    await whenDocumentLoaded()
    await refresh()
  }, [refresh])

  if (bootError) {
    console.warn('[usePerfMonitor]', bootError)
  }

  return {
    ready: state.ready && state.snapshot != null,
    snapshot: state.snapshot,
    sessions: state.sessions,
    thresholds: state.thresholds,
    refresh,
    reloadState,
    refreshAfterLoad,
  }
}
