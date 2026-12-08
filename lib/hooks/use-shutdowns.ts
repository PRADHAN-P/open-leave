'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

export interface Shutdown {
  id: string
  name: string
  start_date: string
  end_date: string
  people: number
}

/** Company shutdowns that still have approved leave, newest first. */
export function useShutdowns() {
  return useQuery({
    queryKey: ['leaves', 'shutdowns'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('leave_requests')
        .select('shutdown_id, reason, start_date, end_date, user_id')
        .not('shutdown_id', 'is', null)
        .eq('status', 'approved')
      if (error) throw error

      const map = new Map<string, Shutdown & { users: Set<string> }>()
      for (const row of data ?? []) {
        const s = map.get(row.shutdown_id) ?? {
          id: row.shutdown_id, name: row.reason ?? 'Company shutdown',
          start_date: row.start_date, end_date: row.end_date, people: 0, users: new Set<string>(),
        }
        if (row.start_date < s.start_date) s.start_date = row.start_date
        if (row.end_date > s.end_date) s.end_date = row.end_date
        s.users.add(row.user_id)
        s.people = s.users.size
        map.set(row.shutdown_id, s)
      }
      return Array.from(map.values()).sort((a, b) => b.start_date.localeCompare(a.start_date)) as Shutdown[]
    },
  })
}

function invalidate(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: ['leaves'] })
  queryClient.invalidateQueries({ queryKey: ['balances'] })
  queryClient.invalidateQueries({ queryKey: ['notifications'] })
}

export function useBookShutdown() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { name: string; leaveTypeId: string; from: string; to: string; userIds: string[] }) => {
      const { data, error } = await supabase.rpc('book_company_shutdown', {
        _name: input.name,
        _leave_type_id: input.leaveTypeId,
        _from: input.from,
        _to: input.to,
        _user_ids: input.userIds,
      })
      if (error) throw error
      return (data ?? []) as { person_id: string; person_name: string; days: number; skipped_reason: string | null }[]
    },
    onSuccess: (rows) => {
      invalidate(queryClient)
      const booked = rows.filter((r) => !r.skipped_reason)
      const skipped = rows.filter((r) => r.skipped_reason)
      toast.success(`Booked for ${booked.length} ${booked.length === 1 ? 'person' : 'people'}`, {
        description: skipped.length
          ? `Skipped (already on leave then): ${skipped.map((r) => r.person_name).join(', ')}`
          : undefined,
        duration: skipped.length ? 10000 : 4000,
      })
    },
    onError: (error: Error) => toast.error(error.message || "Couldn't book the shutdown"),
  })
}

export function useCancelShutdown() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc('cancel_company_shutdown', { _shutdown_id: id })
      if (error) throw error
    },
    onSuccess: () => {
      invalidate(queryClient)
      toast.success('Shutdown undone — days given back')
    },
    onError: (error: Error) => toast.error(error.message || "Couldn't undo the shutdown"),
  })
}
