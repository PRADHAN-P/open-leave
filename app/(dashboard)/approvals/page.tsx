'use client'

import { useDeferredValue, useState } from 'react'
import { redirect } from 'next/navigation'
import { CheckCircle2, Search } from 'lucide-react'
import { LeaveApprovalCard } from '@/components/leaves/LeaveApprovalCard'
import { LeaveRequestTable } from '@/components/leaves/LeaveRequestTable'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { useAllLeaves, usePendingLeaves } from '@/lib/hooks/use-leaves'
import { useAuth } from '@/lib/hooks/use-auth'
import { cn } from '@/lib/utils'

type View = 'pending' | 'all'

export default function ApprovalsPage() {
  const { profile } = useAuth()
  const [view, setView] = useState<View>('pending')
  const [search, setSearch] = useState('')
  const deferredSearch = useDeferredValue(search)
  const { data: pending = [], isLoading: pendingLoading } = usePendingLeaves()
  const { data: allLeaves = [], isLoading: allLoading } = useAllLeaves()

  // Only people who can approve see this page (accounts/viewers use Reports)
  if (profile && profile.role !== 'admin' && profile.role !== 'approver') {
    redirect('/dashboard')
  }

  const q = deferredSearch.trim().toLowerCase()
  const filteredAll = q
    ? allLeaves.filter(
        (leave) =>
          leave.user?.full_name.toLowerCase().includes(q) ||
          leave.leave_type?.name.toLowerCase().includes(q) ||
          leave.status.toLowerCase().includes(q)
      )
    : allLeaves

  const tabs: { value: View; label: string; count: number }[] = [
    { value: 'pending', label: 'Waiting', count: pending.length },
    { value: 'all', label: 'All requests', count: allLeaves.length },
  ]

  return (
    <div className="max-w-4xl space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-1.5" role="tablist" aria-label="Approvals view">
          {tabs.map((tab) => {
            const active = view === tab.value
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setView(tab.value)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm transition-colors',
                  active
                    ? 'border-foreground bg-foreground text-background'
                    : 'border-border bg-card text-foreground/80 hover:bg-muted'
                )}
              >
                {tab.label}
                {tab.count > 0 && (
                  <span className={cn('tabular-nums', active ? 'text-background/70' : 'text-muted-foreground')}>
                    {tab.count}
                  </span>
                )}
              </button>
            )
          })}
        </div>

        {view === 'all' && (
          <div className="relative sm:w-72">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name, type or status"
              aria-label="Search requests"
              className="pl-9"
            />
          </div>
        )}
      </div>

      {view === 'pending' ? (
        pendingLoading ? (
          <div className="surface-panel divide-y divide-border">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3.5 px-5 py-5">
                <Skeleton className="h-10 w-10 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-3 w-64" />
                </div>
              </div>
            ))}
          </div>
        ) : pending.length === 0 ? (
          <div className="surface-panel flex flex-col items-center px-6 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" aria-hidden="true" />
            </div>
            <p className="mt-4 text-sm text-muted-foreground">Nothing waiting. You&apos;re all caught up.</p>
          </div>
        ) : (
          <ul className="surface-panel divide-y divide-border overflow-hidden">
            {profile &&
              pending.map((request) => <LeaveApprovalCard key={request.id} request={request} approver={profile} />)}
          </ul>
        )
      ) : (
        <LeaveRequestTable
          requests={filteredAll}
          loading={allLoading}
          showUser
          emptyMessage={q ? 'No requests match that search.' : 'No leave requests yet.'}
        />
      )}
    </div>
  )
}
