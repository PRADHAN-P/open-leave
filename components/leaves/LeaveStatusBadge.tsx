import { Badge } from '@/components/ui/badge'
import { capitalise } from '@/lib/utils'
import type { LeaveStatus } from '@/lib/types'

export function LeaveStatusBadge({ status }: { status: LeaveStatus }) {
  const variantMap: Record<LeaveStatus, 'pending' | 'approved' | 'declined' | 'cancelled'> = {
    pending: 'pending',
    approved: 'approved',
    declined: 'declined',
    cancelled: 'cancelled',
  }

  return (
    <Badge variant={variantMap[status]}>
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" aria-hidden="true" />
      {capitalise(status)}
    </Badge>
  )
}
