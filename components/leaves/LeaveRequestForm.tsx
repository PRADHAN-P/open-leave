'use client'

import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { AlertCircle } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useCreateLeave, useLeaveBalances } from '@/lib/hooks/use-leaves'
import { useLeaveTypes } from '@/lib/hooks/use-leave-types'
import { useHolidays } from '@/lib/hooks/use-holidays'
import { useUserApprovers } from '@/lib/hooks/use-users'
import { calculateBusinessDays, cn, pluralise, todayISO } from '@/lib/utils'
import type { Profile } from '@/lib/types'

const schema = z.object({
  leave_type_id: z.string().min(1, 'Please choose a leave type'),
  start_date: z.string().min(1, 'Pick a start date'),
  end_date: z.string().min(1, 'Pick an end date'),
  reason: z.string().max(500, 'Keep it under 500 characters').optional(),
}).refine(
  (data) => new Date(data.start_date) <= new Date(data.end_date),
  { message: 'End date must be on or after the start date', path: ['end_date'] }
)

type FormData = z.infer<typeof schema>

interface LeaveRequestFormProps {
  profile: Profile
  onSuccess?: () => void
  onCancel?: () => void
}

export function LeaveRequestForm({ profile, onSuccess, onCancel }: LeaveRequestFormProps) {
  const router = useRouter()
  const { data: leaveTypes = [] } = useLeaveTypes(true)
  const { data: balances = [] } = useLeaveBalances(profile.id)
  const { data: holidays = [] } = useHolidays()
  const { data: designatedApprovers = [] } = useUserApprovers(profile.id)
  const createLeave = useCreateLeave()

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<FormData>({ resolver: zodResolver(schema) })

  const watchedType = watch('leave_type_id')
  const watchedStart = watch('start_date')
  const watchedEnd = watch('end_date')

  const daysLeftFor = (leaveTypeId: string) => {
    const balance = balances.find((b) => b.leave_type_id === leaveTypeId)
    return balance ? Math.max(balance.total_days - balance.used_days, 0) : null
  }
  const availableDays = watchedType ? daysLeftFor(watchedType) : null

  const totalDays =
    watchedStart && watchedEnd && new Date(watchedStart) <= new Date(watchedEnd)
      ? calculateBusinessDays(new Date(watchedStart), new Date(watchedEnd), holidays)
      : 0

  const isOverBalance = availableDays !== null && totalDays > availableDays
  const today = todayISO()

  // Who will get the request: designated approvers, else the manager, else admins
  const approverNames = designatedApprovers.length
    ? designatedApprovers.map((a) => a.full_name || a.email).filter(Boolean).join(', ')
    : profile.manager?.full_name || profile.manager?.email || null

  async function onSubmit(values: FormData) {
    await createLeave.mutateAsync({
      user_id: profile.id,
      leave_type_id: values.leave_type_id,
      start_date: values.start_date,
      end_date: values.end_date,
      total_days: totalDays,
      reason: values.reason?.trim() || undefined,
    })

    if (onSuccess) {
      onSuccess()
      return
    }
    router.push('/leaves')
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      <div className="space-y-1.5">
        <Label htmlFor="leave_type_id">Type of leave</Label>
        <Select onValueChange={(value) => setValue('leave_type_id', value, { shouldValidate: true })}>
          <SelectTrigger id="leave_type_id" aria-invalid={!!errors.leave_type_id}>
            <SelectValue placeholder="Choose one" />
          </SelectTrigger>
          <SelectContent>
            {leaveTypes.map((leaveType) => {
              const left = daysLeftFor(leaveType.id)
              return (
                <SelectItem key={leaveType.id} value={leaveType.id}>
                  <span className="flex items-center gap-2">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: leaveType.color }}
                      aria-hidden="true"
                    />
                    {leaveType.name}
                    {left !== null && (
                      <span className="text-muted-foreground">· {pluralise(left, 'day')} left</span>
                    )}
                  </span>
                </SelectItem>
              )
            })}
          </SelectContent>
        </Select>
        {errors.leave_type_id && <p className="text-xs text-destructive">{errors.leave_type_id.message}</p>}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="start_date">From</Label>
          <Input type="date" id="start_date" min={today} aria-invalid={!!errors.start_date} {...register('start_date')} />
          {errors.start_date && <p className="text-xs text-destructive">{errors.start_date.message}</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="end_date">To</Label>
          <Input
            type="date"
            id="end_date"
            min={watchedStart || today}
            aria-invalid={!!errors.end_date}
            {...register('end_date')}
          />
          {errors.end_date && <p className="text-xs text-destructive">{errors.end_date.message}</p>}
        </div>
      </div>

      {/* Live summary */}
      <div
        className={cn(
          'flex items-start gap-2.5 rounded-lg px-3.5 py-3 text-sm',
          isOverBalance ? 'bg-destructive/10 text-destructive' : 'bg-secondary text-foreground'
        )}
        aria-live="polite"
      >
        {isOverBalance && <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />}
        <p>
          {totalDays === 0 ? (
            <span className="text-muted-foreground">Pick your dates to see how many days this uses.</span>
          ) : (
            <>
              <span className="font-medium">{pluralise(totalDays, 'working day')}</span>
              {availableDays !== null &&
                (isOverBalance
                  ? ` — ${pluralise(totalDays - availableDays, 'day')} more than you have left.`
                  : ` · ${pluralise(availableDays - totalDays, 'day')} left after this.`)}
            </>
          )}
        </p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="reason">
          Note <span className="font-normal text-muted-foreground">(optional)</span>
        </Label>
        <Textarea
          id="reason"
          rows={3}
          placeholder="Anything your approver should know, like handover details"
          {...register('reason')}
        />
        {errors.reason && <p className="text-xs text-destructive">{errors.reason.message}</p>}
      </div>

      <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-muted-foreground">
          {approverNames ? `Goes to ${approverNames}` : 'Goes to your admins'} · weekends and public holidays aren&apos;t counted
        </p>
        <div className="flex gap-2 sm:shrink-0">
          <Button
            type="button"
            variant="outline"
            className="flex-1 sm:flex-none"
            onClick={() => (onCancel ? onCancel() : router.back())}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            className="flex-1 sm:flex-none"
            loading={createLeave.isPending}
            disabled={totalDays === 0}
          >
            Send request
          </Button>
        </div>
      </div>
    </form>
  )
}
