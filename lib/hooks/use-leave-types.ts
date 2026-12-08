'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'
import { toast } from 'sonner'
import type { LeaveType } from '@/lib/types'

const supabase = createClient()

export function useLeaveTypes(activeOnly = false) {
  return useQuery({
    queryKey: ['leave-types', activeOnly],
    queryFn: async () => {
      let query = supabase.from('leave_types').select('*').order('name')
      if (activeOnly) query = query.eq('is_active', true)
      const { data, error } = await query
      if (error) throw error
      return data as LeaveType[]
    },
  })
}

interface CreateLeaveTypePayload {
  name: string
  days_allowed: number
  color: string
}

export function useCreateLeaveType() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (payload: CreateLeaveTypePayload) => {
      const { data, error } = await supabase
        .from('leave_types')
        .insert(payload)
        .select()
        .single()

      if (error) throw error
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leave-types'] })
      toast.success('Leave type created!')
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to create leave type')
    },
  })
}

interface UpdateLeaveTypePayload {
  id: string
  name?: string
  days_allowed?: number
  color?: string
  is_active?: boolean
}

export function useUpdateLeaveType() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, ...payload }: UpdateLeaveTypePayload) => {
      const { data, error } = await supabase
        .from('leave_types')
        .update(payload)
        .eq('id', id)
        .select()
        .single()

      if (error) throw error
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leave-types'] })
      toast.success('Leave type updated!')
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to update leave type')
    },
  })
}
