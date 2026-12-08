'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { useUpdateLeaveStatus } from '@/lib/hooks/use-leaves'
import { formatDate, formatRelativeTime, getInitials, pluralise } from '@/lib/utils'
import type { LeaveRequest, Profile } from '@/lib/types'

interface LeaveApprovalCardProps {
  request: LeaveRequest
  approver: Profile
}

export function LeaveApprovalCard({ request, approver }: LeaveApprovalCardProps) {
  const [decision, setDecision] = useState<'approved' | 'declined' | null>(null)
  const [note, setNote] = useState('')
  const updateStatus = useUpdateLeaveStatus()

  async function confirm() {
    if (!decision) return
    await updateStatus.mutateAsync({
      id: request.id,
      status: decision,
      approver_id: approver.id,
      approver_note: note.trim() || undefined,
    })
    setDecision(null)
    setNote('')
  }

  const dates =
    request.start_date === request.end_date
      ? formatDate(request.start_date, 'EEE d MMM')
      : `${formatDate(request.start_date, 'EEE d MMM')} – ${formatDate(request.end_date, 'EEE d MMM')}`

  return (
    <li className="px-5 py-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <div className="flex min-w-0 flex-1 gap-3.5">
          <Avatar className="h-10 w-10">
            <AvatarImage src={request.user?.avatar_url ?? undefined} />
            <AvatarFallback className="bg-secondary text-xs font-medium text-foreground">
              {getInitials(request.user?.full_name ?? 'U')}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-foreground">
              {request.user?.full_name}
              <span className="ml-2 font-normal text-muted-foreground">{formatRelativeTime(request.created_at)}</span>
            </p>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-sm text-muted-foreground">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: request.leave_type?.color ?? '#0569FF' }}
                aria-hidden="true"
              />
              <span className="text-foreground">{request.leave_type?.name}</span>
              <span aria-hidden="true">·</span>
              <span>{dates}</span>
              <span aria-hidden="true">·</span>
              <span>{pluralise(request.total_days, 'day')}</span>
            </p>
            {request.reason && (
              <p className="mt-2 border-l-2 border-border pl-3 text-sm text-foreground/80">{request.reason}</p>
            )}
          </div>
        </div>

        {!decision && (
          <div className="flex gap-2 sm:shrink-0">
            <Button variant="outline" className="flex-1 sm:flex-none" onClick={() => setDecision('declined')}>
              Decline
            </Button>
            <Button className="flex-1 sm:flex-none" onClick={() => setDecision('approved')}>
              Approve
            </Button>
          </div>
        )}
      </div>

      {decision && (
        <div className="mt-4 space-y-3 rounded-lg bg-muted/60 p-4 sm:ml-[54px]">
          <label htmlFor={`note-${request.id}`} className="block text-sm font-medium text-foreground">
            {decision === 'approved' ? 'Approve' : 'Decline'} this request?{' '}
            <span className="font-normal text-muted-foreground">
              Add a note {decision === 'declined' ? 'so they know why' : '(optional)'}
            </span>
          </label>
          <Textarea
            id={`note-${request.id}`}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            rows={2}
            autoFocus
            placeholder={decision === 'declined' ? 'e.g. We are short-staffed that week' : 'e.g. Enjoy the break!'}
          />
          <div className="flex justify-end gap-2">
            <Button
              variant="ghost"
              onClick={() => {
                setDecision(null)
                setNote('')
              }}
            >
              Back
            </Button>
            <Button
              variant={decision === 'declined' ? 'destructive' : 'default'}
              loading={updateStatus.isPending}
              onClick={confirm}
            >
              {decision === 'approved' ? 'Approve' : 'Decline'}
            </Button>
          </div>
        </div>
      )}
    </li>
  )
}
