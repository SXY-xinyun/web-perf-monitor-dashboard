import { useMutation } from '@tanstack/react-query'
import type { SessionSnapshot } from '@perf-monitor/sdk'
import {
  buildReportPayload,
  reportPerfMetrics,
  type PerfReportPayload,
  type PerfReportResponse,
} from '../api/reportPerf'
import { captureError } from '../lib/errorCapture'

export interface UseReportPerfOptions {
  /** Auto-report when snapshot id changes and metrics look ready. Default false. */
  auto?: boolean
}

/**
 * TanStack Query mutation wrapper around mock perf beacon upload.
 */
export function useReportPerf() {
  return useMutation<PerfReportResponse, Error, SessionSnapshot | PerfReportPayload>({
    mutationKey: ['perf-report'],
    mutationFn: async (input) => {
      const payload =
        'sessionId' in input && 'reportedAt' in input
          ? (input as PerfReportPayload)
          : buildReportPayload(input as SessionSnapshot)
      try {
        return await reportPerfMetrics(payload)
      } catch (err) {
        captureError(err, 'perf-report')
        throw err
      }
    },
  })
}
