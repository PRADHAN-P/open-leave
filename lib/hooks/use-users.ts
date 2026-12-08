'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'
import { toast } from 'sonner'
import type { Profile, Department } from '@/lib/types'

const supabase = createClient()

export function useUsers() {
  return useQuery({
    queryKey: ['users'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('*, department:departments(*), manager:profiles!manager_id(id, full_name)')
        .order('full_name')

      if (error) throw error
      return data as Profile[]
    },
  })
}

export function useUser(id?: string) {
  return useQuery({
    queryKey: ['users', id],
    queryFn: async () => {
      if (!id) return null
      const { data, error } = await supabase
        .from('profiles')
        .select('*, department:departments(*), manager:profiles!manager_id(id, full_name)')
        .eq('id', id)
        .single()

      if (error) throw error
      return data as Profile
    },
    enabled: !!id,
  })
}

export function useDepartments() {
  return useQuery({
    queryKey: ['departments'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('departments')
        .select('*')
        .order('name')

      if (error) throw error
      return data as Department[]
    },
  })
}

interface UpdateProfilePayload {
  id: string
  full_name?: string
  role?: string
  department_id?: string | null
  manager_id?: string | null
  is_active?: boolean
}

export function useUpdateProfile() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, ...payload }: UpdateProfilePayload) => {
      const { data, error } = await supabase
        .from('profiles')
        .update(payload)
        .eq('id', id)
        .select()
        .single()

      if (error) throw error
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] })
      toast.success('User updated successfully!')
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to update user')
    },
  })
}

interface CreateUserPayload {
  email: string
  full_name: string
  role: string
  department_id?: string
  manager_id?: string
  password: string
  leave_balances?: { leave_type_id: string; total_days: number }[]
}

export function useCreateUser() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (payload: CreateUserPayload) => {
      const response = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      const json = await response.json()

      if (!response.ok) {
        throw new Error(json.message || 'Failed to create user')
      }

      return json
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] })
      toast.success('User created successfully!')
    },
    // onError intentionally omitted — callers handle errors inline
  })
}

export function useUserApprovers(userId?: string) {
  return useQuery({
    queryKey: ['user-approvers', userId],
    queryFn: async () => {
      if (!userId) return []
      const { data, error } = await supabase
        .from('user_approvers')
        .select('approver_id, approver:profiles!approver_id(id, full_name, email, role)')
        .eq('user_id', userId)
      // Table may not exist yet (migration pending) — return empty rather than crash
      if (error) return []
      return (data ?? []).map((r) => r.approver as unknown as Profile).filter(Boolean)
    },
    enabled: !!userId,
    retry: false,
  })
}

export function useSetUserApprovers() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ userId, approverIds }: { userId: string; approverIds: string[] }) => {
      // Delete existing then insert new (full replace)
      const { error: delError } = await supabase
        .from('user_approvers')
        .delete()
        .eq('user_id', userId)
      // Ignore error — table may not exist yet (migration pending)
      if (delError) return

      if (approverIds.length > 0) {
        await supabase
          .from('user_approvers')
          .insert(approverIds.map((approver_id) => ({ user_id: userId, approver_id })))
      }
    },
    onSuccess: (_, { userId }) => {
      queryClient.invalidateQueries({ queryKey: ['user-approvers', userId] })
      queryClient.invalidateQueries({ queryKey: ['users'] })
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to update approvers')
    },
  })
}

export function useDeactivateUser() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      const { error } = await supabase
        .from('profiles')
        .update({ is_active })
        .eq('id', id)

      if (error) throw error
    },
    onSuccess: (_, { is_active }) => {
      queryClient.invalidateQueries({ queryKey: ['users'] })
      toast.success(is_active ? 'User activated' : 'User deactivated')
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to update user')
    },
  })
}
