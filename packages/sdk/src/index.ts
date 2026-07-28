import { evaluateAlerts, mergeThresholds } from './alerts'
import { collectBandwidth } from './collectors/bandwidth'
import { collectCls } from './collectors/cls'
import { collectLcp } from './collectors/lcp'
import { collectPaint } from './collectors/paint'
import { collectResources } from './collectors/resource'
import { collectTti } from './collectors/tti'
import { PerfStore } from './store'
import type {
  CoreMetrics,
  PerfMonitorOptions,
  SessionSnapshot,
  SnapshotListener,
  Thresholds,
} from './types'

function uid(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`
}

function emptyMetrics(): CoreMetrics {
  return { fp: null, fcp: null, lcp: null, cls: null, tti: null }
}

function createSession(): SessionSnapshot {
  const now = Date.now()
  return {
    id: uid(),
    url: typeof location !== 'undefined' ? location.href : '',
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
    createdAt: now,
    updatedAt: now,
    metrics: emptyMetrics(),
    samples: [],
    resources: [],
    bandwidth: {
      effectiveType: null,
      downlink: null,
      rtt: null,
      saveData: null,
      estimatedMbps: null,
    },
    alerts: [],
  }
}

export class PerfMonitor {
  private static instance: PerfMonitor | null = null

  private options: Required<Pick<PerfMonitorOptions, 'sampleRate' | 'dbName' | 'autoPersist'>> & {
    thresholds: ReturnType<typeof mergeThresholds>
  }
  private store: PerfStore
  private session: SessionSnapshot
  private listeners = new Set<SnapshotListener>()
  private cleanups: Array<() => void> = []
  private persistTimer: number | null = null
  private stopped = false
  private bootstrapped = false

  private constructor(options: PerfMonitorOptions = {}) {
    this.options = {
      sampleRate: options.sampleRate ?? 1,
      dbName: options.dbName ?? 'perf-monitor-db',
      autoPersist: options.autoPersist ?? true,
      thresholds: mergeThresholds(options.thresholds),
    }
    this.store = new PerfStore(this.options.dbName)
    this.session = createSession()
  }

  static init(options?: PerfMonitorOptions): PerfMonitor {
    if (PerfMonitor.instance) {
      // Do not overwrite persisted thresholds on re-init / StrictMode remount
      return PerfMonitor.instance
    }
    const monitor = new PerfMonitor(options)
    PerfMonitor.instance = monitor
    void monitor.bootstrap()
    return monitor
  }

  static getInstance(): PerfMonitor | null {
    return PerfMonitor.instance
  }

  private async bootstrap(): Promise<void> {
    if (this.bootstrapped || this.stopped) return
    if (Math.random() > this.options.sampleRate) {
      this.stopped = true
      return
    }

    const saved = await this.store.getThresholds()
    if (this.stopped) return

    if (saved) {
      this.options.thresholds = mergeThresholds(saved)
    } else {
      await this.store.setThresholds(this.options.thresholds)
    }
    if (this.stopped) return

    this.startCollectors()
    this.schedulePersist()
    this.emit()
  }

  private startCollectors(): void {
    this.bootstrapped = true

    const register = (dispose: () => void) => {
      if (this.stopped) {
        dispose()
        return
      }
      this.cleanups.push(dispose)
    }

    register(collectPaint((partial) => this.patchMetrics(partial)))
    register(collectLcp((partial) => this.patchMetrics(partial)))
    register(collectCls((partial) => this.patchMetrics(partial)))
    register(collectTti((partial) => this.patchMetrics(partial)))
    register(
      collectResources((resources) => {
        this.session.resources = resources
        this.touch()
        this.schedulePersist()
        this.emit()
      }),
    )
    register(
      collectBandwidth(
        () => this.session.resources,
        (bandwidth) => {
          this.session.bandwidth = bandwidth
          this.touch()
          this.schedulePersist()
          this.emit()
        },
      ),
    )

    const sampleTimer = window.setInterval(() => {
      if (this.stopped) return
      this.session.samples.push({
        timestamp: Date.now(),
        metrics: { ...this.session.metrics },
      })
      if (this.session.samples.length > 50) {
        this.session.samples = this.session.samples.slice(-50)
      }
      this.schedulePersist()
      this.emit()
    }, 2000)
    register(() => window.clearInterval(sampleTimer))
  }

  private tearDownCollectors(): void {
    for (const c of this.cleanups) {
      try {
        c()
      } catch {
        /* ignore */
      }
    }
    this.cleanups = []
    this.bootstrapped = false
    if (this.persistTimer != null) {
      window.clearTimeout(this.persistTimer)
      this.persistTimer = null
    }
  }

  /**
   * Persist current session, open a new session, and re-ingest Performance API data.
   * Paint/LCP reflect the current navigation (browser cannot reset them without reload).
   */
  async recapture(): Promise<SessionSnapshot> {
    await this.persist()
    this.tearDownCollectors()
    this.stopped = false
    this.session = createSession()
    this.startCollectors()
    this.session.alerts = evaluateAlerts(
      this.session.id,
      this.session.metrics,
      this.options.thresholds,
      [],
    )
    this.schedulePersist()
    this.emit()
    return this.getSnapshot()
  }

  private patchMetrics(partial: Partial<CoreMetrics>): void {
    this.session.metrics = { ...this.session.metrics, ...partial }
    this.session.alerts = evaluateAlerts(
      this.session.id,
      this.session.metrics,
      this.options.thresholds,
      this.session.alerts,
    )
    this.touch()
    this.schedulePersist()
    this.emit()
  }

  private touch(): void {
    this.session.updatedAt = Date.now()
  }

  private schedulePersist(): void {
    if (!this.options.autoPersist || this.stopped) return
    if (this.persistTimer != null) window.clearTimeout(this.persistTimer)
    this.persistTimer = window.setTimeout(() => {
      this.persistTimer = null
      void this.persist()
    }, 300)
  }

  async persist(): Promise<void> {
    const samples =
      this.session.samples.length > 50
        ? this.session.samples.slice(-50)
        : this.session.samples
    if (samples !== this.session.samples) this.session.samples = samples
    await this.store.saveSession({ ...this.session, samples: [...samples] })
  }

  private emit(): void {
    const snap = this.getSnapshot()
    for (const fn of this.listeners) fn(snap)
  }

  getSnapshot(): SessionSnapshot {
    return structuredClone
      ? structuredClone(this.session)
      : JSON.parse(JSON.stringify(this.session))
  }

  subscribe(listener: SnapshotListener): () => void {
    this.listeners.add(listener)
    listener(this.getSnapshot())
    return () => this.listeners.delete(listener)
  }

  getThresholds(): Thresholds {
    return { ...this.options.thresholds }
  }

  async setThresholds(thresholds: Thresholds): Promise<void> {
    this.options.thresholds = mergeThresholds({
      ...this.options.thresholds,
      ...thresholds,
    })
    await this.store.setThresholds(this.options.thresholds)
    this.session.alerts = evaluateAlerts(
      this.session.id,
      this.session.metrics,
      this.options.thresholds,
      [],
    )
    this.touch()
    this.schedulePersist()
    this.emit()
  }

  async listSessions(): Promise<SessionSnapshot[]> {
    return this.store.listSessions()
  }

  async getSession(id: string): Promise<SessionSnapshot | null> {
    return this.store.getSession(id)
  }

  async deleteSession(id: string): Promise<void> {
    await this.store.deleteSession(id)
  }

  getStore(): PerfStore {
    return this.store
  }

  stop(): void {
    this.stopped = true
    this.tearDownCollectors()
    void this.persist()
    if (PerfMonitor.instance === this) PerfMonitor.instance = null
  }
}

export type {
  AlertRecord,
  BandwidthInfo,
  CoreMetrics,
  MetricName,
  MetricSample,
  PerfMonitorOptions,
  ResourceTimingEntry,
  SessionSnapshot,
  SnapshotListener,
  Thresholds,
} from './types'

export { DEFAULT_THRESHOLDS, mergeThresholds, evaluateAlerts } from './alerts'
export { PerfStore } from './store'
export { isValidResource, shouldKeepResource } from './collectors/resource'
