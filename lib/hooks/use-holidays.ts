'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'
import { toast } from 'sonner'
import type { PublicHoliday } from '@/lib/types'

const supabase = createClient()

export function useHolidays(year?: number) {
  const y = year ?? new Date().getFullYear()

  return useQuery({
    queryKey: ['holidays', y],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('public_holidays')
        .select('*')
        .gte('date', `${y}-01-01`)
        .lte('date', `${y}-12-31`)
        .order('date')

      if (error) throw error
      return data as PublicHoliday[]
    },
  })
}

export function useCreateHoliday() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (payload: { name: string; date: string; description?: string }) => {
      const { data, error } = await supabase
        .from('public_holidays')
        .insert(payload)
        .select()
        .single()

      if (error) throw error
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['holidays'] })
      toast.success('Holiday added!')
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to add holiday')
    },
  })
}

export function useDeleteHoliday() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('public_holidays').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['holidays'] })
      toast.success('Holiday removed!')
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to remove holiday')
    },
  })
}

export function useSyncHolidays() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ countryCode, year }: { countryCode: string; year: number }) => {
      const res = await fetch('/api/holidays/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ countryCode, year }),
      })

      const data = await res.json()
      if (!res.ok) throw new Error(data.message || 'Failed to sync holidays')
      return data as { inserted: number; year: number; countryCode: string }
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['holidays'] })
      toast.success(`Imported ${data.inserted} public holidays for ${data.year}`)
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to sync holidays')
    },
  })
}
