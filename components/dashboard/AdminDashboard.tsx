'use client'

import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { usePendingLeaves, useTodayLeaves } from '@/lib/hooks/use-leaves'
import { WhosAway } from './WhosAway'
import { formatDate, getFirstName, getGreeting, getInitials, pluralise } from '@/lib/utils'
import type { LeaveRequest, Profile } from '@/lib/types'

function PersonRow({ leave, detail }: { leave: LeaveRequest; detail: string }) {
  return (
    <div className="flex items-center gap-3 py-3">
      <Avatar className="h-9 w-9">
        <AvatarImage src={leave.user?.avatar_url ?? undefined} />
        <AvatarFallback className="bg-secondary text-xs font-medium text-foreground">
          {getInitials(leave.user?.full_name ?? 'U')}
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-foreground">{leave.user?.full_name}</p>
        <p className="truncate text-sm text-muted-foreground">{detail}</p>
      </div>
    </div>
  )
}

export function AdminDashboard({ profile }: { profile: Profile }) {
  const { data: pending = [], isLoading: pendingLoading } = usePendingLeaves()
  const { data: todayLeaves = [] } = useTodayLeaves()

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
            {pendingLoading ? (
              <Skeleton className="h-12 w-16 bg-white/20" />
            ) : (
              <p className="text-5xl font-light tabular-nums leading-none">{pending.length}</p>
            )}
            <p className="mt-2 text-sm text-white/70">
              {pending.length === 1 ? 'request needs' : 'requests need'} your decision
            </p>
          </div>
        </div>
        <Button asChild className="mt-8 bg-white text-foreground hover:bg-white/90">
          <Link href="/approvals">
            Review requests
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Button>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="surface-panel p-6">
          <div className="flex items-center justify-between">
            <h3 className="font-medium text-foreground">Waiting for approval</h3>
            <Link href="/approvals" className="text-sm text-primary hover:underline">
              View all
            </Link>
          </div>
          <div className="mt-2 divide-y divide-border">
            {pendingLoading ? (
              <Skeleton className="my-3 h-12 w-full" />
            ) : pending.length === 0 ? (
              <p className="py-6 text-sm text-muted-foreground">You&apos;re all caught up.</p>
            ) : (
              pending.slice(0, 5).map((leave) => (
                <PersonRow
                  key={leave.id}
                  leave={leave}
                  detail={`${leave.leave_type?.name ?? 'Leave'} · ${formatDate(leave.start_date, 'd MMM')} – ${formatDate(leave.end_date, 'd MMM')} · ${pluralise(leave.total_days, 'day')}`}
                />
              ))
            )}
          </div>
        </section>

        <WhosAway currentUserId={profile.id} showUpcoming />
      </div>
    </div>
  )
}
