import type { SessionSnapshot, Thresholds } from '@perf-monitor/sdk'
import { PerfMonitor } from '@perf-monitor/sdk'

/** Keep at most N historical sessions in IndexedDB */
export const MAX_SESSION_HISTORY = 50

/** Keep at most N in-session metric samples */
export const MAX_SAMPLE_HISTORY = 50

type Listener = () => void

interface PerfStoreState {
  ready: boolean
  snapshot: SessionSnapshot | null
  sessions: SessionSnapshot[]
  thresholds: Thresholds
  lastPersistedAt: number | null
  persistCount: number
}

const DEFAULT_THRESHOLDS: Thresholds = {
  fp: 1000,
  fcp: 1800,
  lcp: 2500,
  cls: 0.1,
  tti: 3800,
}

/**
 * Dashboard-side store wrapping SDK.
 * Auto-persist is owned by PerfMonitor.schedulePersist — this store only
 * mirrors snapshot / session list and trims history. It never writes IndexedDB
 * from a subscribe→setState→subscribe cycle.
 */
class DashboardPerfStore {
  private state: PerfStoreState = {
    ready: false,
    snapshot: null,
    sessions: [],
    thresholds: { ...DEFAULT_THRESHOLDS },
    lastPersistedAt: null,
    persistCount: 0,
  }

  private listeners = new Set<Listener>()
  private unsubMonitor: (() => void) | null = null
  private sessionsTimer: number | null = null
  /** Prevent overlapping listSessions refresh storms */
  private sessionsLoading = false
  /** Fingerprint of last snapshot applied — skip redundant setState */
  private lastSnapKey = ''

  getState = (): PerfStoreState => this.state

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private emit(): void {
    for (const l of this.listeners) l()
  }

  private setState(patch: Partial<PerfStoreState>): void {
    this.state = { ...this.state, ...patch }
    this.emit()
  }

  private snapKey(snap: SessionSnapshot): string {
    return [
      snap.id,
      snap.updatedAt,
      snap.metrics.fp,
      snap.metrics.fcp,
      snap.metrics.lcp,
      snap.metrics.cls,
      snap.metrics.tti,
      snap.resources.length,
      snap.alerts.length,
      snap.samples.length,
    ].join('|')
  }

  /** Bind to a live PerfMonitor instance (call after load / init). */
  attach(monitor: PerfMonitor): void {
    this.detach()

    this.setState({
      ready: true,
      thresholds: monitor.getThresholds(),
      snapshot: monitor.getSnapshot(),
    })

    // Mirror snapshot + thresholds — setThresholds() also emits, so cards update
    this.unsubMonitor = monitor.subscribe((snap) => {
      const thr = monitor.getThresholds()
      const key = `${this.snapKey(snap)}|${thr.fcp}|${thr.lcp}|${thr.cls}|${thr.tti}|${thr.fp}`
      if (key === this.lastSnapKey) return
      this.lastSnapKey = key
      this.setState({ snapshot: snap, thresholds: thr })
      this.scheduleSessionsRefresh(monitor)
    })

    void this.refreshSessions(monitor)
  }

  detach(): void {
    this.unsubMonitor?.()
    this.unsubMonitor = null
    if (this.sessionsTimer != null) {
      window.clearTimeout(this.sessionsTimer)
      this.sessionsTimer = null
    }
    this.lastSnapKey = ''
    this.setState({ ready: false, snapshot: null })
  }

  private scheduleSessionsRefresh(monitor: PerfMonitor): void {
    if (this.sessionsTimer != null) window.clearTimeout(this.sessionsTimer)
    this.sessionsTimer = window.setTimeout(() => {
      void this.refreshSessions(monitor)
    }, 800)
  }

  /**
   * Reload session list from IndexedDB and prune to MAX_SESSION_HISTORY.
   * Prune writes are one-shot deletes — they do not re-enter snapshot subscribe.
   */
  async refreshSessions(monitor?: PerfMonitor | null): Promise<SessionSnapshot[]> {
    const m = monitor ?? PerfMonitor.getInstance()
    if (!m || this.sessionsLoading) return this.state.sessions
    this.sessionsLoading = true
    try {
      let list = await m.listSessions()
      // Newest first already from store; keep latest 50
      if (list.length > MAX_SESSION_HISTORY) {
        const drop = list.slice(MAX_SESSION_HISTORY)
        list = list.slice(0, MAX_SESSION_HISTORY)
        await Promise.all(drop.map((s) => m.deleteSession(s.id)))
      }
      this.setState({
        sessions: list,
        lastPersistedAt: Date.now(),
        persistCount: this.state.persistCount + 1,
      })
      return list
    } finally {
      this.sessionsLoading = false
    }
  }

  async refreshThresholds(monitor?: PerfMonitor | null): Promise<Thresholds> {
    const m = monitor ?? PerfMonitor.getInstance()
    const thresholds = m?.getThresholds() ?? { ...DEFAULT_THRESHOLDS }
    this.setState({ thresholds })
    return thresholds
  }

  /** Pull a fresh snapshot into React state without re-init collectors. */
  refreshSnapshot(): SessionSnapshot | null {
    const m = PerfMonitor.getInstance()
    if (!m) return null
    const snap = m.getSnapshot()
    this.lastSnapKey = this.snapKey(snap)
    this.setState({ snapshot: snap })
    return snap
  }
}

export const perfStore = new DashboardPerfStore()
