import { useEffect } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { PerfMonitor, type SessionSnapshot, type Thresholds } from '@perf-monitor/sdk'

export function useLiveSnapshot(enabled: boolean) {
  const qc = useQueryClient()

  useEffect(() => {
    if (!enabled) return
    const monitor = PerfMonitor.getInstance()
    if (!monitor) return
    return monitor.subscribe((snap) => {
      qc.setQueryData<SessionSnapshot>(['live-snapshot'], snap)
      qc.invalidateQueries({ queryKey: ['sessions'] })
    })
  }, [enabled, qc])

  const { data } = useQuery({
    queryKey: ['live-snapshot'],
    queryFn: () => PerfMonitor.getInstance()?.getSnapshot() ?? null,
    enabled,
    refetchInterval: 2000,
  })

  return data
}

export function useSessions(enabled: boolean) {
  return useQuery({
    queryKey: ['sessions'],
    queryFn: async () => {
      const monitor = PerfMonitor.getInstance()
      if (!monitor) return [] as SessionSnapshot[]
      return monitor.listSessions()
    },
    enabled,
    refetchInterval: 5000,
  })
}

export function useThresholds(enabled: boolean) {
  return useQuery({
    queryKey: ['thresholds'],
    queryFn: async (): Promise<Thresholds> => {
      const monitor = PerfMonitor.getInstance()
      if (!monitor) return { fp: 1000, fcp: 1800, lcp: 2500, cls: 0.1 }
      return monitor.getThresholds()
    },
    enabled,
  })
}
