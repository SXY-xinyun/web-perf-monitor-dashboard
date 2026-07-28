import { useEffect, useState } from 'react'
import {
  getRecentErrors,
  subscribeErrors,
  type CapturedError,
} from '../lib/errorCapture'

/** Lightweight toast strip for the latest captured exception */
export function ErrorToaster() {
  const [latest, setLatest] = useState<CapturedError | null>(null)

  useEffect(() => {
    const recent = getRecentErrors()
    if (recent[0]) setLatest(recent[0])
    return subscribeErrors((entry) => {
      setLatest(entry)
      // Auto-dismiss after a few seconds
      window.setTimeout(() => {
        setLatest((cur) => (cur?.id === entry.id ? null : cur))
      }, 6000)
    })
  }, [])

  if (!latest) return null

  return (
    <div
      role="alert"
      data-testid="error-toaster"
      className="fixed bottom-4 right-4 z-50 max-w-sm rounded border border-[var(--danger)]/40 bg-[var(--bg-1)] px-3 py-2 shadow-lg"
    >
      <p className="mono text-[10px] tracking-wider text-[var(--danger)] uppercase">
        Error · {latest.source}
      </p>
      <p className="mt-1 text-sm text-[var(--text)]">{latest.message}</p>
      <button
        type="button"
        className="mt-2 text-[11px] text-[var(--text-muted)] hover:text-[var(--text)]"
        onClick={() => setLatest(null)}
      >
        关闭
      </button>
    </div>
  )
}
