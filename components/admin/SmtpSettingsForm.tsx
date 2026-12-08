'use client'

import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Eye, EyeOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useSmtpSettings, useSaveSmtpSettings } from '@/lib/hooks/use-smtp-settings'

const schema = z.object({
  host: z.string().min(1, 'Host is required'),
  port: z.coerce.number().int().min(1).max(65535),
  username: z.string().min(1, 'Username is required'),
  password: z.string().min(1, 'Password is required'),
  from_name: z.string().min(1, 'From name is required'),
  from_email: z.string().email('Invalid email address'),
  encryption: z.enum(['none', 'ssl', 'tls']),
  is_active: z.boolean(),
})

type FormData = z.infer<typeof schema>

export function SmtpSettingsForm() {
  const { data: settings, isLoading } = useSmtpSettings()
  const save = useSaveSmtpSettings()
  const [showPassword, setShowPassword] = useState(false)

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isDirty },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      host: '',
      port: 587,
      username: '',
      password: '',
      from_name: '',
      from_email: '',
      encryption: 'tls',
      is_active: false,
    },
  })

  useEffect(() => {
    if (settings) {
      reset({
        host: settings.host,
        port: settings.port,
        username: settings.username,
        password: settings.password,
        from_name: settings.from_name,
        from_email: settings.from_email,
        encryption: settings.encryption,
        is_active: settings.is_active,
      })
    }
  }, [settings, reset])

  async function onSubmit(values: FormData) {
    await save.mutateAsync(values)
    reset(values)
  }

  const isActive = watch('is_active')

  if (isLoading) {
    return (
      <div className="surface-panel max-w-2xl space-y-3 p-6">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-10 animate-pulse rounded-lg bg-muted" />
        ))}
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="surface-panel max-w-2xl divide-y divide-border">
      <section className="space-y-4 p-5 sm:p-6">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Server configuration</h3>
          <p className="text-sm text-muted-foreground">Connection details for your outgoing mail server.</p>
        </div>
          <div className="grid gap-4 sm:grid-cols-[1fr_160px]">
            <div className="space-y-1.5">
              <Label htmlFor="host">SMTP host</Label>
              <Input
                id="host"
                placeholder="smtp.example.com"
               
                {...register('host')}
              />
              {errors.host && <p className="text-xs text-destructive">{errors.host.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="port">Port</Label>
              <Input
                id="port"
                type="number"
                placeholder="587"
               
                {...register('port')}
              />
              {errors.port && <p className="text-xs text-destructive">{errors.port.message}</p>}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="encryption">Encryption</Label>
            <Select
              defaultValue={settings?.encryption ?? 'tls'}
              onValueChange={(value) => setValue('encryption', value as 'none' | 'ssl' | 'tls', { shouldDirty: true })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="tls">TLS (recommended · port 587)</SelectItem>
                <SelectItem value="ssl">SSL (port 465)</SelectItem>
                <SelectItem value="none">None (port 25 · not recommended)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <p className="text-xs text-muted-foreground">
            TLS on port 587 works for most providers. Gmail needs an App Password with 2-step verification on.
          </p>
      </section>

      <section className="space-y-4 p-5 sm:p-6">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Authentication</h3>
          <p className="text-sm text-muted-foreground">Credentials used to authenticate with the mail server.</p>
        </div>
          <div className="space-y-1.5">
            <Label htmlFor="username">Username</Label>
            <Input
              id="username"
              type="email"
              placeholder="you@example.com"
             
              {...register('username')}
            />
            {errors.username && <p className="text-xs text-destructive">{errors.username.message}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="smtp_password">Password</Label>
            <div className="relative">
              <Input
                id="smtp_password"
                type={showPassword ? 'text' : 'password'}
                placeholder="••••••••••••"
                className="pr-10"
                autoComplete="new-password"
                {...register('password')}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.password && <p className="text-xs text-destructive">{errors.password.message}</p>}
          </div>
      </section>

      <section className="space-y-4 p-5 sm:p-6">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Sender identity</h3>
          <p className="text-sm text-muted-foreground">How outgoing emails appear to recipients.</p>
        </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="from_name">From name</Label>
              <Input
                id="from_name"
                placeholder="Your Company"
               
                {...register('from_name')}
              />
              {errors.from_name && <p className="text-xs text-destructive">{errors.from_name.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="from_email">From email</Label>
              <Input
                id="from_email"
                type="email"
                placeholder="noreply@company.com"
               
                {...register('from_email')}
              />
              {errors.from_email && <p className="text-xs text-destructive">{errors.from_email.message}</p>}
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 rounded-lg border border-border px-4 py-3">
            <div id="smtp-enable-label">
              <p className="text-sm font-medium text-foreground">Send emails</p>
              <p className="text-xs text-muted-foreground">Email people about requests and decisions using this server.</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isActive}
              aria-labelledby="smtp-enable-label"
              onClick={() => setValue('is_active', !isActive, { shouldDirty: true })}
              className={`relative h-6 w-11 rounded-full transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
                isActive ? 'bg-primary' : 'bg-input'
              }`}
            >
              <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                  isActive ? 'translate-x-5' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>
      </section>

      <div className="flex items-center justify-end gap-3 p-5 sm:px-6">
        {isDirty && <p className="text-sm text-muted-foreground">You have unsaved changes</p>}
        <Button
          type="submit"
          loading={save.isPending}
          disabled={!isDirty}
        >
          Save settings
        </Button>
      </div>
    </form>
  )
}
