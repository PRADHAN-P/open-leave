'use client'

import { addDays } from 'date-fns'
import { Skeleton } from '@/components/ui/skeleton'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { useTeamAbsences, type TeamAbsence } from '@/lib/hooks/use-leaves'
import { formatDate, getInitials, todayISO } from '@/lib/utils'

const WINDOW_DAYS = 14

function AwayRow({ absence, today }: { absence: TeamAbsence; today: string }) {
  const when =
    absence.start_date <= today
      ? `Away until ${formatDate(absence.end_date, 'EEE d MMM')}`
      : absence.start_date === absence.end_date
        ? `Away ${formatDate(absence.start_date, 'EEE d MMM')}`
        : `Away ${formatDate(absence.start_date, 'EEE d MMM')} – ${formatDate(absence.end_date, 'EEE d MMM')}`

  return (
    <li className="flex items-center gap-3 py-2.5">
      <Avatar className="h-8 w-8">
        <AvatarImage src={absence.avatar_url ?? undefined} />
        <AvatarFallback className="bg-secondary text-[11px] font-medium text-foreground">
          {getInitials(absence.full_name)}
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-foreground">{absence.full_name}</p>
        <p className="truncate text-sm text-muted-foreground">{when}</p>
      </div>
    </li>
  )
}

interface WhosAwayProps {
  currentUserId: string
  /** Admins/approvers also see the next two weeks; employees only see today (enforced in the DB too). */
  showUpcoming?: boolean
}

/** Colleagues on approved leave — names and dates only. */
export function WhosAway({ currentUserId, showUpcoming = false }: WhosAwayProps) {
  const today = todayISO()
  const { data: absences = [], isLoading, isError } = useTeamAbsences(
    today,
    showUpcoming ? todayISO(addDays(new Date(), WINDOW_DAYS)) : today
  )

  const others = absences.filter((a) => a.user_id !== currentUserId)
  const groups = [
    { label: 'Today', items: others.filter((a) => a.start_date <= today), empty: 'Everyone’s in.' },
    ...(showUpcoming
      ? [
          {
            label: `Next ${WINDOW_DAYS} days`,
            items: others.filter((a) => a.start_date > today),
            empty: 'No one else is booked off.',
          },
        ]
      : []),
  ]

  return (
    <section className="surface-panel p-6">
      <h3 className="font-medium text-foreground">{showUpcoming ? 'Who’s away' : 'Away today'}</h3>
      {isLoading ? (
        <Skeleton className="mt-4 h-12 w-full" />
      ) : isError ? (
        <p className="py-6 text-sm text-muted-foreground">Couldn&apos;t load who&apos;s away right now.</p>
      ) : (
        <div className="mt-3 space-y-4">
          {groups.map((group) => (
            <div key={group.label}>
              {showUpcoming && <p className="text-xs font-medium text-muted-foreground">{group.label}</p>}
              {group.items.length === 0 ? (
                <p className="py-2.5 text-sm text-muted-foreground">{group.empty}</p>
              ) : (
                <ul className="divide-y divide-border">
                  {group.items.map((a) => (
                    <AwayRow key={`${a.user_id}-${a.start_date}`} absence={a} today={today} />
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
