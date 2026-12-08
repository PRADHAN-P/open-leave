'use client'

import { useState } from 'react'
import type { ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import { Sidebar } from '@/components/layout/Sidebar'
import { Header } from '@/components/layout/Header'
import { MobileSidebar } from '@/components/layout/MobileSidebar'
import { useAuth } from '@/lib/hooks/use-auth'
import { useUnreadCount } from '@/lib/hooks/use-notifications'

const pageTitles: Record<string, { title: string; description?: string }> = {
  '/dashboard': { title: 'Home' },
  '/leaves': { title: 'My leave', description: 'Your requests and what you have left' },
  '/leaves/apply': { title: 'Request time off', description: 'Pick your dates and we will handle the rest' },
  '/approvals': { title: 'Approvals', description: 'Requests waiting on your decision' },
  '/users': { title: 'People', description: 'Everyone on the team and their access' },
  '/leave-types': { title: 'Leave types', description: 'How each kind of leave works' },
  '/holidays': { title: 'Public holidays', description: 'Days the whole company is off' },
  '/notifications': { title: 'Notifications', description: 'What has happened recently' },
  '/settings': { title: 'Settings', description: 'Email delivery and system setup' },
  '/reports': { title: 'Reports', description: 'Leave taken by person and type' },
}

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const pathname = usePathname()
  const { profile, loading, signOut } = useAuth()
  const { data: unreadCount = 0 } = useUnreadCount(profile?.id)

  const pageInfo = pageTitles[pathname] ?? { title: 'Leave' }

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-background px-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <p className="text-sm text-muted-foreground">Getting things ready…</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <div className="hidden lg:flex lg:shrink-0">
        <Sidebar profile={profile} unreadCount={unreadCount} onSignOut={signOut} />
      </div>

      <MobileSidebar
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        profile={profile}
        unreadCount={unreadCount}
        onSignOut={signOut}
      />

      <div className="flex flex-1 flex-col overflow-hidden">
        <Header
          title={pageInfo.title}
          description={pageInfo.description}
          onMenuClick={() => setMobileOpen(true)}
          unreadCount={unreadCount}
        />
        <main className="flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            {children}
          </div>
        </main>
      </div>
    </div>
  )
}
