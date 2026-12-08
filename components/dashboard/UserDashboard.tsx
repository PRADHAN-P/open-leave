'use client'

import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { LeaveStatusBadge } from '@/components/leaves/LeaveStatusBadge'
import { getBalanceHealth } from '@/lib/leave-insights'
import { useLeaveBalances, useMyLeaves } from '@/lib/hooks/use-leaves'
import { WhosAway } from './WhosAway'
import { financialYear, formatDate, formatFinancialYear, getFirstName, getGreeting, pluralise, todayISO } from '@/lib/utils'
import type { Profile } from '@/lib/types'

export function UserDashboard({ profile }: { profile: Profile }) {
  const today = todayISO()

  const { data: myLeaves = [], isLoading: leavesLoading } = useMyLeaves(profile.id)
  const { data: balances = [], isLoading: balancesLoading } = useLeaveBalances(profile.id)

  const { remaining } = getBalanceHealth(balances)
  // Pending + approved requests that haven't finished yet, soonest first
  const upcoming = myLeaves
    .filter((l) => (l.status === 'pending' || l.status === 'approved') && l.end_date >= today)
    .sort((a, b) => a.start_date.localeCompare(b.start_date))
    .slice(0, 5)


  return (
    <div className="space-y-6">
      <section className="bg-brand-gradient rounded-2xl px-6 py-8 text-white sm:px-10 sm:py-10">
        <div className="flex flex-col gap-8 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <p className="text-sm text-white/70">{formatDate(new Date(), 'EEEE, d MMMM')}</p>
            <h2 className="text-3xl font-normal tracking-tight sm:text-4xl">
              {getGreeting()}, {getFirstName(profile.full_name)}
            </h2>
          </div>
          <div className="sm:text-right">
            {balancesLoading ? (
              <Skeleton className="h-12 w-24 bg-white/20" />
            ) : (
              <p className="text-5xl font-light tabular-nums leading-none">{remaining}</p>
            )}
            <p className="mt-2 text-sm text-white/70">days of leave left in {formatFinancialYear(financialYear())}</p>
          </div>
        </div>
        <Button asChild className="mt-8 bg-white text-foreground hover:bg-white/90">
          <Link href="/leaves/apply">
            Request time off
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Button>
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="surface-panel p-6">
          <div className="flex items-center justify-between">
            <h3 className="font-medium text-foreground">Your upcoming leave</h3>
            <Link href="/leaves" className="text-sm text-primary hover:underline">
              View all
            </Link>
          </div>
          <div className="mt-4 divide-y divide-border">
            {leavesLoading ? (
              <Skeleton className="h-12 w-full" />
            ) : upcoming.length === 0 ? (
              <p className="py-6 text-sm text-muted-foreground">Nothing booked yet.</p>
            ) : (
              upcoming.map((leave) => (
                <div key={leave.id} className="flex items-center justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">{leave.leave_type?.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {formatDate(leave.start_date, 'd MMM')} – {formatDate(leave.end_date, 'd MMM')} ·{' '}
                      {pluralise(leave.total_days, 'day')}
                    </p>
                  </div>
                  <LeaveStatusBadge status={leave.status} />
                </div>
              ))
            )}
          </div>
        </section>

        <WhosAway currentUserId={profile.id} />

        <section className="surface-panel p-6">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="font-medium text-foreground">Your balances</h3>
            <span className="text-xs text-muted-foreground">{formatFinancialYear(financialYear())}</span>
          </div>
          <div className="mt-4 divide-y divide-border">
            {balancesLoading ? (
              <Skeleton className="h-12 w-full" />
            ) : balances.length === 0 ? (
              <p className="py-6 text-sm text-muted-foreground">No leave balances set up yet.</p>
            ) : (
              [...balances]
                .sort((a, b) => (a.leave_type?.name ?? '').localeCompare(b.leave_type?.name ?? ''))
                .map((balance) => (
                  <div key={balance.id} className="flex items-center justify-between gap-4 py-3">
                    <p className="text-sm text-foreground">{balance.leave_type?.name}</p>
                    <p className="text-sm tabular-nums text-muted-foreground">
                      <span className="font-medium text-foreground">
                        {Math.max(balance.total_days - balance.used_days, 0)}
                      </span>{' '}
                      / {balance.total_days}
                    </p>
                  </div>
                ))
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
