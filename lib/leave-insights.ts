import { isAfter, isBefore, isWithinInterval, parseISO, startOfDay } from 'date-fns'
import type { LeaveBalance, LeaveRequest, LeaveStatus, PublicHoliday } from '@/lib/types'

export function getLeaveStatusCount(leaves: LeaveRequest[], status: LeaveStatus) {
  return leaves.filter((leave) => leave.status === status).length
}

export function getApprovedLeaveDays(leaves: LeaveRequest[]) {
  return leaves
    .filter((leave) => leave.status === 'approved')
    .reduce((total, leave) => total + leave.total_days, 0)
}

export function getRemainingBalanceDays(balances: LeaveBalance[]) {
  return balances.reduce(
    (total, balance) => total + Math.max(balance.total_days - balance.used_days, 0),
    0
  )
}

export function getBalanceHealth(balances: LeaveBalance[]) {
  const totalAllowance = balances.reduce((total, balance) => total + balance.total_days, 0)
  const totalUsed = balances.reduce((total, balance) => total + balance.used_days, 0)
  const utilization = totalAllowance > 0 ? Math.round((totalUsed / totalAllowance) * 100) : 0

  return {
    totalAllowance,
    totalUsed,
    remaining: Math.max(totalAllowance - totalUsed, 0),
    utilization,
  }
}

export function getUpcomingApprovedLeaves(leaves: LeaveRequest[], limit = 5) {
  const today = startOfDay(new Date())

  return leaves
    .filter((leave) => leave.status === 'approved' && isAfter(parseISO(leave.start_date), today))
    .sort((left, right) => left.start_date.localeCompare(right.start_date))
    .slice(0, limit)
}

export function getCurrentLeaveWindow(leaves: LeaveRequest[]) {
  const today = startOfDay(new Date())

  return leaves.filter((leave) => {
    if (leave.status !== 'approved') {
      return false
    }

    return isWithinInterval(today, {
      start: startOfDay(parseISO(leave.start_date)),
      end: startOfDay(parseISO(leave.end_date)),
    })
  })
}

export function getUpcomingHolidays(holidays: PublicHoliday[], limit = 5) {
  const today = startOfDay(new Date())

  return holidays
    .filter((holiday) => !isBefore(parseISO(holiday.date), today))
    .sort((left, right) => left.date.localeCompare(right.date))
    .slice(0, limit)
}

export function getNearestLeaveDate(leaves: LeaveRequest[]) {
  return getUpcomingApprovedLeaves(leaves, 1)[0] ?? null
}

export interface LeaveReportRow {
  userId: string
  fullName: string
  department: string | null
  byType: Record<string, number>
  total: number
}

export function buildLeaveReport(leaves: LeaveRequest[]): LeaveReportRow[] {
  const map = new Map<string, LeaveReportRow>()

  for (const leave of leaves) {
    if (!leave.user_id) continue

    if (!map.has(leave.user_id)) {
      map.set(leave.user_id, {
        userId: leave.user_id,
        fullName: leave.user?.full_name ?? 'Unknown',
        department: (leave.user as any)?.department?.name ?? null,
        byType: {},
        total: 0,
      })
    }

    const row = map.get(leave.user_id)!
    const typeName = leave.leave_type?.name ?? 'Other'
    row.byType[typeName] = (row.byType[typeName] ?? 0) + (leave.total_days ?? 0)
    row.total += leave.total_days ?? 0
  }

  return Array.from(map.values()).sort((a, b) => a.fullName.localeCompare(b.fullName))
}
