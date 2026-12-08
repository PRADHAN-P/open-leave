'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { createClient } from '@/lib/supabase/client'

export interface SmtpSettings {
  id: string
  host: string
  port: number
  username: string
  password: string
  from_name: string
  from_email: string
  encryption: 'none' | 'ssl' | 'tls'
  is_active: boolean
  created_at: string
  updated_at: string
}

export type SmtpSettingsInput = Omit<SmtpSettings, 'id' | 'created_at' | 'updated_at'>

export function useSmtpSettings() {
  const supabase = createClient()
  return useQuery({
    queryKey: ['smtp_settings'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('smtp_settings')
        .select('*')
        .maybeSingle()
      if (error) throw error
      return data as SmtpSettings | null
    },
  })
}

export function useSaveSmtpSettings() {
  const supabase = createClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (input: SmtpSettingsInput) => {
      const { data: existing } = await supabase
        .from('smtp_settings')
        .select('id')
        .maybeSingle()

      if (existing?.id) {
        const { error } = await supabase
          .from('smtp_settings')
          .update({ ...input, updated_at: new Date().toISOString() })
          .eq('id', existing.id)
        if (error) throw error
      } else {
        const { error } = await supabase
          .from('smtp_settings')
          .insert(input)
        if (error) throw error
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['smtp_settings'] })
      toast.success('SMTP settings saved')
    },
    onError: (error: Error) => {
      toast.error(error.message)
    },
  })
}
