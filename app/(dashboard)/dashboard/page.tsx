'use client'

import { useAuth } from '@/lib/hooks/use-auth'
import { UserDashboard } from '@/components/dashboard/UserDashboard'
import { AdminDashboard } from '@/components/dashboard/AdminDashboard'
import { Skeleton } from '@/components/ui/skeleton'

export default function DashboardPage() {
  const { profile, loading } = useAuth()

  if (loading || !profile) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-xl" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Skeleton className="h-64 rounded-xl lg:col-span-2" />
          <Skeleton className="h-64 rounded-xl" />
        </div>
      </div>
    )
  }

  if (profile.role === 'admin' || profile.role === 'approver') {
    return <AdminDashboard profile={profile} />
  }

  return <UserDashboard profile={profile} />
}
