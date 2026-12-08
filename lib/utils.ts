import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { format, differenceInBusinessDays, addDays, isWeekend, parseISO } from 'date-fns'
import type { PublicHoliday } from './types'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatDate(date: string | Date, fmt = 'MMM d, yyyy'): string {
  const d = typeof date === 'string' ? parseISO(date) : date
  return format(d, fmt)
}

export function formatDateTime(date: string | Date): string {
  const d = typeof date === 'string' ? parseISO(date) : date
  return format(d, 'MMM d, yyyy h:mm a')
}

export function formatRelativeTime(date: string | Date): string {
  const d = typeof date === 'string' ? parseISO(date) : date
  const now = new Date()
  const diffMs = now.getTime() - d.getTime()
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMins / 60)
  const diffDays = Math.floor(diffHours / 24)

  if (diffMins < 1) return 'just now'
  if (diffMins < 60) return `${diffMins}m ago`
  if (diffHours < 24) return `${diffHours}h ago`
  if (diffDays < 7) return `${diffDays}d ago`
  return formatDate(d)
}

export function calculateBusinessDays(
  startDate: Date,
  endDate: Date,
  holidays: PublicHoliday[] = []
): number {
  const holidayDates = new Set(holidays.map((h) => h.date))
  let count = 0
  let current = new Date(startDate)

  while (current <= endDate) {
    const dateStr = format(current, 'yyyy-MM-dd')
    if (!isWeekend(current) && !holidayDates.has(dateStr)) {
      count++
    }
    current = addDays(current, 1)
  }

  return count
}

export function getInitials(name: string): string {
  return name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)
}

export function getRoleBadgeColor(role: string): string {
  const map: Record<string, string> = {
    admin: 'bg-purple-100 text-purple-700',
    approver: 'bg-blue-100 text-blue-700',
    user: 'bg-gray-100 text-gray-700',
  }
  return map[role] ?? map.user
}

export function getLeaveStatusColor(status: string): string {
  const map: Record<string, string> = {
    pending: 'bg-amber-100 text-amber-700',
    approved: 'bg-green-100 text-green-700',
    declined: 'bg-red-100 text-red-700',
    cancelled: 'bg-gray-100 text-gray-500',
  }
  return map[status] ?? map.pending
}

export function capitalise(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1)
}

export function pluralise(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? '' : 's'}`
}

export function getGreeting(date = new Date()): string {
  const hour = date.getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

export function getFirstName(name?: string | null): string {
  return name?.trim().split(/\s+/)[0] ?? 'there'
}

/** Today's date as yyyy-MM-dd in the user's own timezone (toISOString would give the UTC date). */
export function todayISO(date = new Date()): string {
  return format(date, 'yyyy-MM-dd')
}

/** Australian financial year (1 Jul – 30 Jun) as the year it starts: 15 Mar 2027 → 2026. Matches public.financial_year(). */
export function financialYear(date: Date | string = new Date()): number {
  const d = typeof date === 'string' ? parseISO(date) : date
  return d.getMonth() < 6 ? d.getFullYear() - 1 : d.getFullYear()
}

/** 2026 → "FY 2026–27" */
export function formatFinancialYear(startYear: number): string {
  return `FY ${startYear}–${String((startYear + 1) % 100).padStart(2, '0')}`
}
