'use client'

import { X } from 'lucide-react'
import { Sidebar } from './Sidebar'
import type { Profile } from '@/lib/types'

interface MobileSidebarProps {
  open: boolean
  onClose: () => void
  profile: Profile | null
  unreadCount?: number
  onSignOut: () => void
}

export function MobileSidebar({ open, onClose, profile, unreadCount, onSignOut }: MobileSidebarProps) {
  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      <div className="absolute inset-0 bg-stone-900/40" onClick={onClose} />
      <div className="absolute left-0 top-0 h-full shadow-xl">
        <Sidebar profile={profile} unreadCount={unreadCount} onSignOut={onSignOut} />
        <button
          onClick={onClose}
          className="absolute right-3 top-4 rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label="Close menu"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}
