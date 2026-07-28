import type { ReactNode } from 'react'
import { Header } from './Header'

type Tab = 'overview' | 'alerts' | 'settings'

export interface DashboardLayoutProps {
  tab: Tab
  onTabChange: (t: Tab) => void
  live: boolean
  sessionId: string
  onRefresh?: () => void
  sidebar: ReactNode
  children: ReactNode
}

/**
 * Overall dashboard shell: header + sidebar + main content grid.
 */
export function DashboardLayout({
  tab,
  onTabChange,
  live,
  sessionId,
  onRefresh,
  sidebar,
  children,
}: DashboardLayoutProps) {
  return (
    <div className="mx-auto max-w-[1400px] px-4 py-6 md:px-8 md:py-8">
      <Header
        tab={tab}
        onTabChange={onTabChange}
        live={live}
        sessionId={sessionId}
        onRefresh={onRefresh}
      />

      <div className="mt-6 grid gap-5 lg:grid-cols-[240px_1fr]">
        <aside className="anim-fade-up space-y-4" style={{ animationDelay: '40ms' }}>
          {sidebar}
        </aside>
        <main className="min-w-0 space-y-5">{children}</main>
      </div>
    </div>
  )
}
