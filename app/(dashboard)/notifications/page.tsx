'use client'

import { useEffect } from 'react'
import { useNotifications } from '@/lib/hooks/use-notifications'
import { useAuth } from '@/lib/hooks/use-auth'
import { NotificationList } from '@/components/notifications/NotificationList'
import { Skeleton } from '@/components/ui/skeleton'

export default function NotificationsPage() {
  const { profile } = useAuth()
  const { data: notifications = [], isLoading, setupRealtime } = useNotifications(profile?.id)

  useEffect(() => {
    if (!profile?.id) return
    return setupRealtime(profile.id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id])

  return (
    <div className="max-w-3xl">
      {isLoading || !profile ? (
        <div className="surface-panel divide-y divide-border">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="space-y-2 px-5 py-4">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-3 w-72" />
            </div>
          ))}
        </div>
      ) : (
        <NotificationList notifications={notifications} userId={profile.id} />
      )}
    </div>
  )
}
