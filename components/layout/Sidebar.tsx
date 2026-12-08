'use client'

import { ROLE_LABELS } from '@/components/users/UserTable'
import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  LayoutDashboard,
  CalendarDays,
  Users,
  CheckSquare,
  Bell,
  ListChecks,
  LogOut,
  KeyRound,
  Settings,
  BarChart2,
  PartyPopper,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Logo } from '@/components/layout/Logo'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { getInitials } from '@/lib/utils'
import { ChangePasswordDialog } from '@/components/profile/ChangePasswordDialog'
import type { Profile } from '@/lib/types'

interface NavItem {
  label: string
  href: string
  icon: React.ComponentType<{ className?: string }>
  roles?: string[]
}

const navGroups: { label: string; items: NavItem[] }[] = [
  {
    label: 'You',
    items: [
      { label: 'Home', href: '/dashboard', icon: LayoutDashboard },
      { label: 'My leave', href: '/leaves', icon: CalendarDays },
      { label: 'Holidays', href: '/holidays', icon: PartyPopper },
      { label: 'Notifications', href: '/notifications', icon: Bell },
    ],
  },
  {
    label: 'Team',
    items: [
      { label: 'Approvals', href: '/approvals', icon: CheckSquare, roles: ['admin', 'approver'] },
      { label: 'Reports', href: '/reports', icon: BarChart2, roles: ['admin', 'approver', 'viewer'] },
      { label: 'People', href: '/users', icon: Users, roles: ['admin', 'viewer'] },
      { label: 'Leave types', href: '/leave-types', icon: ListChecks, roles: ['admin'] },
      { label: 'Settings', href: '/settings', icon: Settings, roles: ['admin'] },
    ],
  },
]

interface SidebarProps {
  profile: Profile | null
  unreadCount?: number
  onSignOut: () => void
}

export function Sidebar({ profile, unreadCount = 0, onSignOut }: SidebarProps) {
  const pathname = usePathname()
  const [passwordDialogOpen, setPasswordDialogOpen] = useState(false)

  const canSee = (item: NavItem) => !item.roles || (profile?.role && item.roles.includes(profile.role))

  return (
    <aside className="flex h-full w-[260px] flex-col border-r border-border bg-card">
      <div className="flex h-16 items-center px-5">
        <Logo height={45} />
      </div>

      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-4" aria-label="Main">
        {navGroups.map((group) => {
          const items = group.items.filter(canSee)
          if (items.length === 0) return null
          return (
            <div key={group.label}>
              <p className="px-3 pb-2 text-xs font-medium text-muted-foreground">{group.label}</p>
              <div className="space-y-0.5">
                {items.map((item) => {
                  const isActive = pathname === item.href || pathname.startsWith(item.href + '/')
                  const Icon = item.icon
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={isActive ? 'page' : undefined}
                      className={cn(
                        'group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors',
                        isActive
                          ? 'bg-secondary font-medium text-foreground'
                          : 'text-foreground/75 hover:bg-muted hover:text-foreground'
                      )}
                    >
                      <Icon
                        className={cn(
                          'h-4 w-4 shrink-0',
                          isActive ? 'text-primary' : 'text-muted-foreground group-hover:text-foreground'
                        )}
                      />
                      <span className="flex-1">{item.label}</span>
                      {item.href === '/notifications' && unreadCount > 0 && (
                        <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1.5 text-[11px] font-semibold text-white">
                          {unreadCount > 99 ? '99+' : unreadCount}
                        </span>
                      )}
                    </Link>
                  )
                })}
              </div>
            </div>
          )
        })}
      </nav>

      <div className="border-t border-border p-3">
        <div className="flex items-center gap-3 rounded-lg px-2 py-2">
          <Avatar className="h-9 w-9">
            <AvatarImage src={profile?.avatar_url ?? undefined} />
            <AvatarFallback className="bg-secondary text-xs font-semibold text-secondary-foreground">
              {getInitials(profile?.full_name ?? 'U')}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-foreground">{profile?.full_name}</p>
            <p className="truncate text-xs text-muted-foreground">{profile?.role ? ROLE_LABELS[profile.role] : null}</p>
          </div>
          <button
            onClick={() => setPasswordDialogOpen(true)}
            className="rounded-md p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            aria-label="Change password"
            title="Change password"
          >
            <KeyRound className="h-4 w-4" />
          </button>
          <button
            onClick={onSignOut}
            className="rounded-md p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>

      {profile?.email && (
        <ChangePasswordDialog
          open={passwordDialogOpen}
          onOpenChange={setPasswordDialogOpen}
          email={profile.email}
        />
      )}
    </aside>
  )
}
