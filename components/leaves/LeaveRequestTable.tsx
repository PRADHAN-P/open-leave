'use client'

import { useState } from 'react'
import { CalendarDays, ChevronRight } from 'lucide-react'
import { formatDate, getInitials, pluralise } from '@/lib/utils'
import { LeaveStatusBadge } from './LeaveStatusBadge'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useCancelLeave } from '@/lib/hooks/use-leaves'
import type { LeaveRequest } from '@/lib/types'

interface LeaveRequestTableProps {
  requests: LeaveRequest[]
  loading?: boolean
  showUser?: boolean
  currentUserId?: string
  emptyMessage?: string
}

function dateRange(start: string, end: string) {
  return start === end
    ? formatDate(start, 'EEE d MMM yyyy')
    : `${formatDate(start, 'EEE d MMM')} – ${formatDate(end, 'EEE d MMM yyyy')}`
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-6 py-3">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-right text-sm text-foreground">{children}</dd>
    </div>
  )
}

export function LeaveRequestTable({
  requests,
  loading,
  showUser = false,
  currentUserId,
  emptyMessage = 'Nothing here yet.',
}: LeaveRequestTableProps) {
  const [cancelId, setCancelId] = useState<string | null>(null)
  const [viewRequest, setViewRequest] = useState<LeaveRequest | null>(null)
  const cancelLeave = useCancelLeave()

  if (loading) {
    return (
      <div className="surface-panel divide-y divide-border">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="flex items-center gap-4 p-4">
            <Skeleton className="h-12 w-12 rounded-lg" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-48" />
            </div>
          </div>
        ))}
      </div>
    )
  }

  if (requests.length === 0) {
    return (
      <div className="surface-panel flex flex-col items-center px-6 py-14 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-secondary">
          <CalendarDays className="h-5 w-5 text-primary" aria-hidden="true" />
        </div>
        <p className="mt-4 text-sm text-muted-foreground">{emptyMessage}</p>
      </div>
    )
  }

  const canCancel = (request: LeaveRequest) =>
    request.status === 'pending' && !!currentUserId && request.user_id === currentUserId

  return (
    <>
      <ul className="surface-panel divide-y divide-border overflow-hidden">
        {requests.map((request) => (
          <li key={request.id} className="content-visibility-auto">
            <button
              type="button"
              onClick={() => setViewRequest(request)}
              className="flex w-full items-center gap-4 px-4 py-4 text-left transition-colors hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none sm:px-5"
            >
              {showUser ? (
                <Avatar className="h-11 w-11">
                  <AvatarImage src={request.user?.avatar_url ?? undefined} />
                  <AvatarFallback className="bg-secondary text-xs font-medium text-foreground">
                    {getInitials(request.user?.full_name ?? 'U')}
                  </AvatarFallback>
                </Avatar>
              ) : (
                <div
                  className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-lg border border-border bg-card"
                  aria-hidden="true"
                >
                  <span className="text-[10px] font-medium uppercase leading-none text-muted-foreground">
                    {formatDate(request.start_date, 'MMM')}
                  </span>
                  <span className="mt-1 text-lg font-semibold leading-none text-foreground">
                    {formatDate(request.start_date, 'd')}
                  </span>
                </div>
              )}

              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-foreground">
                  {showUser ? request.user?.full_name : request.leave_type?.name}
                </p>
                <p className="mt-0.5 truncate text-sm text-muted-foreground">
                  {showUser && <>{request.leave_type?.name} · </>}
                  {dateRange(request.start_date, request.end_date)}
                  <span className="hidden sm:inline"> · {pluralise(request.total_days, 'day')}</span>
                </p>
              </div>

              <LeaveStatusBadge status={request.status} />
              <ChevronRight className="hidden h-4 w-4 shrink-0 text-muted-foreground sm:block" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>

      <Dialog open={!!viewRequest} onOpenChange={(open) => !open && setViewRequest(null)}>
        <DialogContent className="sm:max-w-md">
          {viewRequest && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2.5">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: viewRequest.leave_type?.color ?? '#0569FF' }}
                    aria-hidden="true"
                  />
                  {viewRequest.leave_type?.name}
                </DialogTitle>
                <DialogDescription>
                  {showUser && viewRequest.user?.full_name ? `${viewRequest.user.full_name} · ` : ''}
                  {pluralise(viewRequest.total_days, 'day')}
                </DialogDescription>
              </DialogHeader>

              <dl className="divide-y divide-border">
                <Detail label="Dates">{dateRange(viewRequest.start_date, viewRequest.end_date)}</Detail>
                <Detail label="Status">
                  <LeaveStatusBadge status={viewRequest.status} />
                </Detail>
                <Detail label="Submitted">{formatDate(viewRequest.created_at, 'd MMM yyyy')}</Detail>
                {viewRequest.approver?.full_name && (
                  <Detail label="Reviewed by">{viewRequest.approver.full_name}</Detail>
                )}
                {viewRequest.reason && <Detail label="Reason">{viewRequest.reason}</Detail>}
                {viewRequest.approver_note && <Detail label="Note">{viewRequest.approver_note}</Detail>}
              </dl>

              {canCancel(viewRequest) && (
                <DialogFooter>
                  <Button
                    variant="outline"
                    className="text-destructive hover:text-destructive"
                    onClick={() => {
                      setCancelId(viewRequest.id)
                      setViewRequest(null)
                    }}
                  >
                    Cancel this request
                  </Button>
                </DialogFooter>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!cancelId} onOpenChange={(open) => !open && setCancelId(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Cancel this request?</DialogTitle>
            <DialogDescription>Your approver will no longer see it in their queue.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelId(null)}>
              Keep it
            </Button>
            <Button
              variant="destructive"
              loading={cancelLeave.isPending}
              onClick={async () => {
                if (!cancelId) return
                await cancelLeave.mutateAsync(cancelId)
                setCancelId(null)
              }}
            >
              Yes, cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
