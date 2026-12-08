'use client'

import { useAuth } from '@/lib/hooks/use-auth'
import { LeaveRequestForm } from '@/components/leaves/LeaveRequestForm'
import { Skeleton } from '@/components/ui/skeleton'

export default function ApplyLeavePage() {
  const { profile, loading } = useAuth()

  if (loading || !profile) {
    return (
      <div className="space-y-4">
        <Skeleton className="mx-auto h-[480px] max-w-lg rounded-xl" />
      </div>
    )
  }

  return (
    <div className="surface-panel mx-auto max-w-lg p-6">
      <LeaveRequestForm profile={profile} />
    </div>
  )
}
