'use client'

import { useState } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { LeaveRequestTable } from '@/components/leaves/LeaveRequestTable'
import { LeaveRequestForm } from '@/components/leaves/LeaveRequestForm'
import { useLeaveBalances, useMyLeaves } from '@/lib/hooks/use-leaves'
import { useAuth } from '@/lib/hooks/use-auth'
import { cn, financialYear, formatFinancialYear } from '@/lib/utils'
import type { LeaveStatus } from '@/lib/types'

type Filter = LeaveStatus | 'all'

const filters: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'declined', label: 'Declined' },
  { value: 'cancelled', label: 'Cancelled' },
]

const emptyMessages: Record<Filter, string> = {
  all: "You haven't requested any leave yet.",
  pending: 'Nothing waiting for approval.',
  approved: 'No approved leave yet.',
  declined: 'No declined requests.',
  cancelled: 'No cancelled requests.',
}

export default function LeavesPage() {
  const { profile } = useAuth()
  const { data: leaves = [], isLoading } = useMyLeaves(profile?.id)
  const { data: balances = [], isLoading: balancesLoading } = useLeaveBalances(profile?.id)
  const [modalOpen, setModalOpen] = useState(false)
  const [filter, setFilter] = useState<Filter>('all')

  const count = (value: Filter) =>
    value === 'all' ? leaves.length : leaves.filter((leave) => leave.status === value).length
  const visible = filter === 'all' ? leaves : leaves.filter((leave) => leave.status === filter)

  return (
    <div className="space-y-8">
      {/* Balances */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-base font-medium text-foreground">
            Your balance{' '}
            <span className="text-sm font-normal text-muted-foreground">· {formatFinancialYear(financialYear())}</span>
          </h2>
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Request time off
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {balancesLoading
            ? Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[104px] rounded-xl" />)
            : [...balances]
                .sort((a, b) => (a.leave_type?.name ?? '').localeCompare(b.leave_type?.name ?? ''))
                .map((balance) => {
                const left = Math.max(balance.total_days - balance.used_days, 0)
                const pct = balance.total_days > 0 ? Math.min((balance.used_days / balance.total_days) * 100, 100) : 0
                return (
                  <div key={balance.id} className="surface-panel p-4">
                    <p className="truncate text-sm text-muted-foreground">{balance.leave_type?.name}</p>
                    <p className="mt-1 text-2xl font-semibold tabular-nums text-foreground">
                      {left}
                      <span className="ml-1 text-sm font-normal text-muted-foreground">/ {balance.total_days} days</span>
                    </p>
                    <div className="mt-3 h-1 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${pct}%`, backgroundColor: balance.leave_type?.color ?? '#0569FF' }}
                      />
                    </div>
                  </div>
                )
              })}
        </div>
        {!balancesLoading && balances.length === 0 && (
          <p className="text-sm text-muted-foreground">No balances set up yet. Ask your admin if this looks wrong.</p>
        )}
      </section>

      {/* Requests */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-base font-medium text-foreground">Requests</h2>
          <div
            className="scrollbar-hide -mx-4 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:px-0"
            role="group"
            aria-label="Filter requests"
          >
            {filters.map(({ value, label }) => {
              const active = filter === value
              const n = count(value)
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(value)}
                  className={cn(
                    'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm transition-colors',
                    active
                      ? 'border-foreground bg-foreground text-background'
                      : 'border-border bg-card text-foreground/80 hover:bg-muted'
                  )}
                >
                  {label}
                  {n > 0 && (
                    <span className={cn('tabular-nums', active ? 'text-background/70' : 'text-muted-foreground')}>
                      {n}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </div>

        <LeaveRequestTable
          requests={visible}
          loading={isLoading}
          currentUserId={profile?.id}
          emptyMessage={emptyMessages[filter]}
        />
      </section>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Request time off</DialogTitle>
          </DialogHeader>
          {profile && (
            <LeaveRequestForm
              profile={profile}
              onSuccess={() => setModalOpen(false)}
              onCancel={() => setModalOpen(false)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
