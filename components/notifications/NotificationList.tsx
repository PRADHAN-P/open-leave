'use client'

import type { ComponentType } from 'react'
import { Bell, CalendarPlus, CheckCircle2, XCircle } from 'lucide-react'
import { useMarkAsRead, useMarkAllRead } from '@/lib/hooks/use-notifications'
import { cn, formatRelativeTime, pluralise } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import type { Notification, NotificationType } from '@/lib/types'

const iconMap: Record<NotificationType, { icon: ComponentType<{ className?: string }>; color: string }> = {
  leave_approved: { icon: CheckCircle2, color: 'text-emerald-600' },
  leave_declined: { icon: XCircle, color: 'text-rose-600' },
  leave_requested: { icon: CalendarPlus, color: 'text-primary' },
  leave_cancelled: { icon: XCircle, color: 'text-muted-foreground' },
}

interface NotificationListProps {
  notifications: Notification[]
  userId: string
}

export function NotificationList({ notifications, userId }: NotificationListProps) {
  const markAsRead = useMarkAsRead()
  const markAllRead = useMarkAllRead(userId)
  const unreadCount = notifications.filter((n) => !n.is_read).length

  if (notifications.length === 0) {
    return (
      <div className="surface-panel flex flex-col items-center px-6 py-14 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-secondary">
          <Bell className="h-5 w-5 text-primary" aria-hidden="true" />
        </div>
        <p className="mt-4 text-sm text-muted-foreground">You&apos;re all caught up.</p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex min-h-10 items-center justify-between gap-4">
        <p className="text-sm text-muted-foreground">
          {unreadCount > 0 ? `${unreadCount} unread` : 'All read'}
        </p>
        {unreadCount > 0 && (
          <Button variant="ghost" size="sm" onClick={() => markAllRead.mutate()} loading={markAllRead.isPending}>
            Mark all as read
          </Button>
        )}
      </div>

      <ul className="surface-panel divide-y divide-border overflow-hidden">
        {notifications.map((notification) => {
          const { icon: Icon, color } = iconMap[notification.type] ?? iconMap.leave_requested
          const unread = !notification.is_read
          const body = (
            <>
              <Icon className={cn('mt-0.5 h-5 w-5 shrink-0', color)} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-3">
                  <p className={cn('text-sm text-foreground', unread ? 'font-semibold' : 'font-medium')}>
                    {notification.title}
                  </p>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {formatRelativeTime(notification.created_at)}
                  </span>
                </div>
                <p className="mt-0.5 text-sm text-muted-foreground">{notification.message}</p>
              </div>
              <span
                className={cn('mt-2 h-2 w-2 shrink-0 rounded-full', unread ? 'bg-primary' : 'bg-transparent')}
                aria-hidden="true"
              />
            </>
          )

          return (
            <li key={notification.id} className={cn(unread && 'bg-secondary/40')}>
              {unread ? (
                <button
                  type="button"
                  onClick={() => markAsRead.mutate(notification.id)}
                  className="flex w-full items-start gap-3.5 px-5 py-4 text-left transition-colors hover:bg-secondary/70 focus-visible:bg-secondary/70 focus-visible:outline-none"
                  aria-label={`${notification.title}. ${notification.message}. Mark as read`}
                >
                  {body}
                </button>
              ) : (
                <div className="flex items-start gap-3.5 px-5 py-4">{body}</div>
              )}
            </li>
          )
        })}
      </ul>
      <p className="sr-only" aria-live="polite">
        {pluralise(unreadCount, 'unread notification')}
      </p>
    </div>
  )
}
