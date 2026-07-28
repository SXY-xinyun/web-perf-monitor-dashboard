import { useState } from 'react'

interface DemoControlsProps {
  disabled?: boolean
  onAfterDemo?: () => void
}

export function DemoControls({ disabled, onAfterDemo }: DemoControlsProps) {
  const [busy, setBusy] = useState(false)
  const [shiftOn, setShiftOn] = useState(false)

  const loadSlowResource = async () => {
    setBusy(true)
    try {
      await fetch(`https://httpbin.org/delay/2?_=${Date.now()}`, { mode: 'cors' }).catch(
        () =>
          new Promise<void>((resolve) => {
            const img = new Image()
            img.onload = () => resolve()
            img.onerror = () => resolve()
            img.src = `https://picsum.photos/200/100?random=${Date.now()}`
          }),
      )
      onAfterDemo?.()
    } finally {
      setBusy(false)
    }
  }

  const triggerLayoutShift = () => {
    setShiftOn(true)
    const banner = document.createElement('div')
    banner.id = 'cls-demo-banner'
    banner.setAttribute('aria-hidden', 'true')
    banner.style.cssText =
      'height:80px;background:rgba(196,163,90,0.25);border-bottom:1px solid rgba(196,163,90,0.4);display:flex;align-items:center;justify-content:center;font:12px/1 IBM Plex Mono,monospace;color:#c4a35a;'
    banner.textContent = 'LAYOUT SHIFT DEMO'
    document.body.prepend(banner)

    window.setTimeout(() => {
      banner.remove()
      setShiftOn(false)
      onAfterDemo?.()
    }, 900)
  }

  return (
    <section className="glass rounded-lg p-3">
      <h2 className="mb-2 text-xs font-medium tracking-wide text-[var(--text-muted)] uppercase">
        演示控件
      </h2>
      <p className="mb-3 text-[11px] leading-relaxed text-[var(--text-muted)]">
        用于验收瀑布图与 CLS 采集（非纯动效）
      </p>
      <div className="flex flex-col gap-2">
        <button
          type="button"
          disabled={disabled || busy}
          onClick={() => void loadSlowResource()}
          className="rounded border border-[var(--border)] bg-[var(--bg-0)] px-2 py-1.5 text-xs hover:border-[var(--accent)] disabled:opacity-40"
        >
          {busy ? '加载中…' : '模拟慢资源'}
        </button>
        <button
          type="button"
          disabled={disabled || shiftOn}
          onClick={triggerLayoutShift}
          className="rounded border border-[var(--border)] bg-[var(--bg-0)] px-2 py-1.5 text-xs hover:border-[var(--warn)] disabled:opacity-40"
        >
          触发布局偏移
        </button>
      </div>
    </section>
  )
}
