import type { SessionSnapshot } from '@perf-monitor/sdk'

/** Payload sent to a mock analytics / beacon endpoint */
export interface PerfReportPayload {
  sessionId: string
  url: string
  reportedAt: number
  metrics: SessionSnapshot['metrics']
  resourceCount: number
  alertCount: number
  bandwidth: SessionSnapshot['bandwidth']
}

export interface PerfReportResponse {
  ok: true
  reportId: string
  receivedAt: number
  echo: Pick<PerfReportPayload, 'sessionId' | 'metrics'>
}

export class PerfReportError extends Error {
  readonly status?: number
  readonly code: string

  constructor(message: string, code = 'REPORT_FAILED', status?: number) {
    super(message)
    this.name = 'PerfReportError'
    this.code = code
    this.status = status
  }
}

export function buildReportPayload(snapshot: SessionSnapshot): PerfReportPayload {
  return {
    sessionId: snapshot.id,
    url: snapshot.url,
    reportedAt: Date.now(),
    metrics: { ...snapshot.metrics },
    resourceCount: snapshot.resources.length,
    alertCount: snapshot.alerts.length,
    bandwidth: { ...snapshot.bandwidth },
  }
}

/**
 * Simulate posting performance metrics to a backend analytics endpoint.
 * Uses a short delay + occasional failure so TanStack Query retry/error paths are visible.
 */
export async function reportPerfMetrics(
  payload: PerfReportPayload,
  options?: { signal?: AbortSignal; failRate?: number },
): Promise<PerfReportResponse> {
  const failRate = options?.failRate ?? 0.08
  const signal = options?.signal

  if (signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError')
  }

  // Mock network latency
  await new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(() => resolve(), 350 + Math.random() * 450)
    signal?.addEventListener(
      'abort',
      () => {
        window.clearTimeout(timer)
        reject(new DOMException('Aborted', 'AbortError'))
      },
      { once: true },
    )
  })

  if (Math.random() < failRate) {
    console.error('[perf-report] mock backend rejected payload', payload.sessionId)
    throw new PerfReportError('模拟后端埋点上报失败（可重试）', 'MOCK_BACKEND_ERROR', 503)
  }

  const response: PerfReportResponse = {
    ok: true,
    reportId: `rpt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    receivedAt: Date.now(),
    echo: {
      sessionId: payload.sessionId,
      metrics: payload.metrics,
    },
  }

  // Visible in DevTools Network-like console for demo
  console.info('[perf-report] uploaded', response.reportId, payload.metrics)
  return response
}
