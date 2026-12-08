'use client'

import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { SmtpSettingsForm } from '@/components/admin/SmtpSettingsForm'
import { useAuth } from '@/lib/hooks/use-auth'

export default function SettingsPage() {
  const { profile, loading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (!loading && profile && profile.role !== 'admin') {
      router.replace('/dashboard')
    }
  }, [profile, loading, router])

  if (loading || !profile || profile.role !== 'admin') return null

  return (
    <div className="space-y-6">
      <SmtpSettingsForm />
    </div>
  )
}
