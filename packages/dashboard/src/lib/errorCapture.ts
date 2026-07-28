export type ErrorListener = (entry: CapturedError) => void

export interface CapturedError {
  id: string
  message: string
  source: string
  stack?: string
  createdAt: number
}

const listeners = new Set<ErrorListener>()
const recent: CapturedError[] = []
const MAX_RECENT = 20
let installed = false

function push(entry: CapturedError): void {
  recent.unshift(entry)
  if (recent.length > MAX_RECENT) recent.length = MAX_RECENT
  for (const l of listeners) l(entry)
}

export function getRecentErrors(): CapturedError[] {
  return [...recent]
}

export function subscribeErrors(listener: ErrorListener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Log + broadcast a captured error for UI banners / console. */
export function captureError(error: unknown, source = 'app'): CapturedError {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : '未知异常'
  const stack = error instanceof Error ? error.stack : undefined
  const entry: CapturedError = {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    message,
    source,
    stack,
    createdAt: Date.now(),
  }

  console.error(`[${source}]`, message, error)
  push(entry)
  return entry
}

/** Install window.onerror + unhandledrejection hooks (idempotent). */
export function installGlobalErrorCapture(): () => void {
  if (typeof window === 'undefined' || installed) return () => {}
  installed = true

  const onError = (event: ErrorEvent) => {
    captureError(event.error ?? event.message, 'window.onerror')
  }

  const onRejection = (event: PromiseRejectionEvent) => {
    captureError(event.reason, 'unhandledrejection')
  }

  window.addEventListener('error', onError)
  window.addEventListener('unhandledrejection', onRejection)

  return () => {
    window.removeEventListener('error', onError)
    window.removeEventListener('unhandledrejection', onRejection)
    installed = false
  }
}
