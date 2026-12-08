'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'
import { toast } from 'sonner'
import { parseISO } from 'date-fns'
import { calculateBusinessDays, financialYear, todayISO } from '@/lib/utils'
import type { LeaveRequest, LeaveBalance, LeaveStatus, PublicHoliday } from '@/lib/types'

const supabase = createClient()

const LEAVE_SELECT = `
  *,
  user:profiles!user_id(id, full_name, email, avatar_url, department:departments(name)),
  leave_type:leave_types(*),
  approver:profiles!approver_id(id, full_name, email)
`

export function useMyLeaves(userId?: string) {
  return useQuery({
    queryKey: ['leaves', 'mine', userId],
    queryFn: async () => {
      if (!userId) return []
      const { data, error } = await supabase
        .from('leave_requests')
        .select(LEAVE_SELECT)
        .eq('user_id', userId)
        .order('created_at', { ascending: false })

      if (error) throw error
      return data as LeaveRequest[]
    },
    enabled: !!userId,
  })
}

export function useAllLeaves(filters?: { status?: LeaveStatus; search?: string }) {
  return useQuery({
    queryKey: ['leaves', 'all', filters],
    queryFn: async () => {
      let query = supabase
        .from('leave_requests')
        .select(LEAVE_SELECT)
        .order('created_at', { ascending: false })

      if (filters?.status) {
        query = query.eq('status', filters.status)
      }

      const { data, error } = await query
      if (error) throw error
      return data as LeaveRequest[]
    },
  })
}

export function usePendingLeaves() {
  return useQuery({
    queryKey: ['leaves', 'pending'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('leave_requests')
        .select(LEAVE_SELECT)
        .eq('status', 'pending')
        .order('created_at', { ascending: false })

      if (error) throw error
      return data as LeaveRequest[]
    },
  })
}

export function useTodayLeaves() {
  return useQuery({
    queryKey: ['leaves', 'today'],
    queryFn: async () => {
      const today = todayISO()
      const { data, error } = await supabase
        .from('leave_requests')
        .select(LEAVE_SELECT)
        .eq('status', 'approved')
        .lte('start_date', today)
        .gte('end_date', today)

      if (error) throw error
      return data as LeaveRequest[]
    },
  })
}

export function useUpcomingLeaves() {
  return useQuery({
    queryKey: ['leaves', 'upcoming'],
    queryFn: async () => {
      const today = todayISO()
      const { data, error } = await supabase
        .from('leave_requests')
        .select(LEAVE_SELECT)
        .eq('status', 'approved')
        .gt('start_date', today)
        .order('start_date', { ascending: true })
        .limit(10)

      if (error) throw error
      return data as LeaveRequest[]
    },
  })
}

export function useLeaveBalances(userId?: string) {
  return useQuery({
    queryKey: ['balances', userId],
    queryFn: async () => {
      if (!userId) return []
      const year = financialYear()
      const { data, error } = await supabase
        .from('leave_balances')
        .select('*, leave_type:leave_types(*)')
        .eq('user_id', userId)
        .eq('year', year)

      if (error) throw error
      return data as LeaveBalance[]
    },
    enabled: !!userId,
  })
}

interface CreateLeavePayload {
  user_id: string
  leave_type_id: string
  start_date: string
  end_date: string
  total_days: number
  reason?: string
}

export function useCreateLeave() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (payload: CreateLeavePayload) => {
      const { data, error } = await supabase
        .from('leave_requests')
        .insert(payload)
        .select()
        .single()

      if (error) throw error
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leaves'] })
      queryClient.invalidateQueries({ queryKey: ['balances'] })
      toast.success('Leave request submitted successfully!')
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to submit leave request')
    },
  })
}

interface UpdateLeaveStatusPayload {
  id: string
  status: LeaveStatus
  approver_id: string
  approver_note?: string
}

export function useUpdateLeaveStatus() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, status, approver_id, approver_note }: UpdateLeaveStatusPayload) => {
      const { data, error } = await supabase
        .from('leave_requests')
        .update({
          status,
          approver_id,
          approver_note: approver_note || null,
          approved_at: new Date().toISOString(),
        })
        .eq('id', id)
        .select()
        .single()

      if (error) throw error
      return data
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['leaves'] })
      queryClient.invalidateQueries({ queryKey: ['balances'] })
      toast.success(`Leave request ${variables.status === 'approved' ? 'approved' : 'declined'} successfully!`)
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to update leave status')
    },
  })
}

export interface LeaveReportFilters {
  startDate?: string
  endDate?: string
  userId?: string
  status?: LeaveStatus | 'all'
}

export function useLeaveReport(filters?: LeaveReportFilters) {
  return useQuery({
    queryKey: ['leaves', 'report', filters],
    queryFn: async () => {
      let query = supabase
        .from('leave_requests')
        .select(LEAVE_SELECT)
        .order('start_date', { ascending: true })

      const status = filters?.status ?? 'approved'
      if (status !== 'all') query = query.eq('status', status)
      // Any leave that overlaps the period, not just leave that starts in it
      if (filters?.startDate) query = query.gte('end_date', filters.startDate)
      if (filters?.endDate) query = query.lte('start_date', filters.endDate)
      if (filters?.userId) query = query.eq('user_id', filters.userId)

      const { data, error } = await query
      if (error) throw error
      const leaves = data as LeaveRequest[]

      const from = filters?.startDate
      const to = filters?.endDate
      if (!from && !to) return leaves

      // Leave that crosses the period edge only counts the working days inside it (for payroll)
      const { data: holidays = [] } = await supabase
        .from('public_holidays')
        .select('date')
        .gte('date', from ?? '1900-01-01')
        .lte('date', to ?? '2999-12-31')

      return leaves.map((leave) => {
        const start = from && leave.start_date < from ? from : leave.start_date
        const end = to && leave.end_date > to ? to : leave.end_date
        if (start === leave.start_date && end === leave.end_date) return leave
        return {
          ...leave,
          total_days: calculateBusinessDays(parseISO(start), parseISO(end), (holidays ?? []) as PublicHoliday[]),
        }
      })
    },
  })
}

export function useAllBalances(year: number, userId?: string) {
  return useQuery({
    queryKey: ['balances', 'all', year, userId],
    queryFn: async () => {
      let query = supabase
        .from('leave_balances')
        .select('*, leave_type:leave_types(*), user:profiles!user_id(full_name, is_active, department:departments(name))')
        .eq('year', year)
      if (userId) query = query.eq('user_id', userId)
      const { data, error } = await query
      if (error) throw error
      return data as (LeaveBalance & {
        user: { full_name: string; is_active: boolean | null; department: { name: string } | null } | null
      })[]
    },
  })
}

export function useCancelLeave() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('leave_requests')
        .update({ status: 'cancelled' })
        .eq('id', id)

      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leaves'] })
      queryClient.invalidateQueries({ queryKey: ['balances'] })
      toast.success('Leave request cancelled')
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to cancel leave request')
    },
  })
}

export interface TeamAbsence {
  user_id: string
  full_name: string
  avatar_url: string | null
  start_date: string
  end_date: string
}

/** Approved leave of everyone in a date range — names and dates only (no type/reason). */
export function useTeamAbsences(from: string, to: string) {
  return useQuery({
    queryKey: ['leaves', 'team-absences', from, to],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('team_absences', { _from: from, _to: to })
      if (error) throw error
      return (data ?? []) as TeamAbsence[]
    },
    retry: false,
  })
}
