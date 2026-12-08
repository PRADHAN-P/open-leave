'use client'

import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { AlertCircle, ChevronDown, ChevronUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { useCreateUser, useUpdateProfile, useDepartments, useUsers, useUserApprovers, useSetUserApprovers } from '@/lib/hooks/use-users'
import { useLeaveTypes } from '@/lib/hooks/use-leave-types'
import type { Profile, LeaveType } from '@/lib/types'

// ── Schemas ────────────────────────────────────────────────────────────────
const createSchema = z.object({
  full_name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  role: z.enum(['admin', 'approver', 'viewer', 'user']),
  department_id: z.string().optional(),
  manager_id: z.string().optional(),
})

const editSchema = z.object({
  full_name: z.string().min(2, 'Name must be at least 2 characters'),
  role: z.enum(['admin', 'approver', 'viewer', 'user']),
  department_id: z.string().optional(),
  manager_id: z.string().optional(),
})

type CreateFormData = z.infer<typeof createSchema>
type EditFormData = z.infer<typeof editSchema>

interface UserFormProps {
  open: boolean
  onClose: () => void
  editUser?: Profile | null
}

export function UserForm({ open, onClose, editUser }: UserFormProps) {
  const isEdit = !!editUser
  const [serverError, setServerError] = useState<string | null>(null)
  const [showBalances, setShowBalances] = useState(false)
  const [balanceOverrides, setBalanceOverrides] = useState<Record<string, number>>({})
  const [selectedApproverIds, setSelectedApproverIds] = useState<string[]>([])

  const { data: departments = [] } = useDepartments()
  const { data: allUsers = [] } = useUsers()
  const { data: leaveTypes = [] } = useLeaveTypes(true)
  const { data: existingApprovers = [] } = useUserApprovers(editUser?.id)
  const createUser = useCreateUser()
  const updateProfile = useUpdateProfile()
  const setUserApprovers = useSetUserApprovers()

  // ── Create form ────────────────────────────────────────────────────────
  const createForm = useForm<CreateFormData>({
    resolver: zodResolver(createSchema),
    defaultValues: { role: 'user' },
  })

  // ── Edit form ──────────────────────────────────────────────────────────
  const editForm = useForm<EditFormData>({
    resolver: zodResolver(editSchema),
    defaultValues: {
      full_name: editUser?.full_name ?? '',
      role: editUser?.role ?? 'user',
      department_id: editUser?.department_id ?? undefined,
      manager_id: editUser?.manager_id ?? undefined,
    },
  })

  // Seed approver selection when editing an existing user
  useEffect(() => {
    if (isEdit) {
      setSelectedApproverIds(existingApprovers.map((a) => a.id))
    }
  }, [existingApprovers, isEdit])

  // Reset when the dialog opens/closes or editUser changes
  useEffect(() => {
    setServerError(null)
    setShowBalances(false)
    setBalanceOverrides({})
    if (!isEdit) setSelectedApproverIds([])

    if (isEdit && editUser) {
      editForm.reset({
        full_name: editUser.full_name,
        role: editUser.role,
        department_id: editUser.department_id ?? undefined,
        manager_id: editUser.manager_id ?? undefined,
      })
    } else {
      createForm.reset({ role: 'user' })
    }
  }, [open, editUser?.id])

  const potentialManagers = allUsers.filter(
    (u) => u.role !== 'user' && u.id !== editUser?.id
  )

  const eligibleApprovers = allUsers.filter(
    (u) => (u.role === 'approver' || u.role === 'admin') && u.id !== editUser?.id
  )

  function toggleApprover(id: string) {
    setSelectedApproverIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )
  }

  // ── Submit handlers ────────────────────────────────────────────────────
  async function handleCreate(values: CreateFormData) {
    setServerError(null)
    try {
      // Build leave balance overrides — only include types where the admin changed the value
      const leaveBalances = leaveTypes
        .filter((lt) => balanceOverrides[lt.id] !== undefined)
        .map((lt) => ({ leave_type_id: lt.id, total_days: balanceOverrides[lt.id] }))

      const created = await createUser.mutateAsync({
        full_name: values.full_name,
        email: values.email,
        password: values.password,
        role: values.role,
        department_id: values.department_id === 'none' ? undefined : values.department_id,
        manager_id: values.manager_id === 'none' ? undefined : values.manager_id,
        leave_balances: leaveBalances.length > 0 ? leaveBalances : undefined,
      })
      // Save approver assignments after user is created
      if (selectedApproverIds.length > 0 && created?.id) {
        await setUserApprovers.mutateAsync({ userId: created.id, approverIds: selectedApproverIds })
      }
      onClose()
    } catch (err: unknown) {
      setServerError(err instanceof Error ? err.message : 'Failed to create user')
    }
  }

  async function handleEdit(values: EditFormData) {
    setServerError(null)
    if (!editUser) return
    try {
      await updateProfile.mutateAsync({
        id: editUser.id,
        full_name: values.full_name,
        role: values.role,
        department_id: values.department_id === 'none' ? null : values.department_id ?? null,
        manager_id: values.manager_id === 'none' ? null : values.manager_id ?? null,
      })
      await setUserApprovers.mutateAsync({ userId: editUser.id, approverIds: selectedApproverIds })
      onClose()
    } catch (err: unknown) {
      setServerError(err instanceof Error ? err.message : 'Failed to update user')
    }
  }

  const isPending = createUser.isPending || updateProfile.isPending

  // ── Render ─────────────────────────────────────────────────────────────
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Edit person' : 'Add a person'}</DialogTitle>
        </DialogHeader>

        {isEdit ? (
          <form onSubmit={editForm.handleSubmit(handleEdit)} className="space-y-5">
            <FormFields
              isEdit
              register={editForm.register}
              errors={editForm.formState.errors}
              setValue={editForm.setValue}
              departments={departments}
              managers={potentialManagers}
              defaultValues={{
                role: editUser?.role,
                department_id: editUser?.department_id ?? undefined,
                manager_id: editUser?.manager_id ?? undefined,
              }}
              serverError={serverError}
              selectedApproverIds={selectedApproverIds}
              onApproverToggle={toggleApprover}
              eligibleApprovers={eligibleApprovers}
            />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
              <Button type="submit" loading={isPending}>Save</Button>
            </DialogFooter>
          </form>
        ) : (
          <form onSubmit={createForm.handleSubmit(handleCreate)} className="space-y-5">
            <FormFields
              isEdit={false}
              register={createForm.register}
              errors={createForm.formState.errors}
              setValue={createForm.setValue}
              departments={departments}
              managers={potentialManagers}
              defaultValues={{ role: 'user' }}
              serverError={serverError}
              selectedApproverIds={selectedApproverIds}
              onApproverToggle={toggleApprover}
              eligibleApprovers={eligibleApprovers}
            />

            {/* Leave balance allocation */}
            {leaveTypes.length > 0 && (
              <div className="overflow-hidden rounded-lg border border-border">
                <button
                  type="button"
                  onClick={() => setShowBalances((v) => !v)}
                  className="flex w-full items-center justify-between px-4 py-3 text-sm font-medium transition-colors hover:bg-muted/50"
                  aria-expanded={showBalances}
                >
                  <span>Custom leave allowance <span className="font-normal text-muted-foreground">(optional)</span></span>
                  <span className="flex items-center gap-2 text-muted-foreground">
                    <span className="text-xs font-normal">
                      {showBalances ? 'Hide' : 'Change'}
                    </span>
                    {showBalances ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </span>
                </button>

                {showBalances && (
                  <div className="space-y-3 border-t border-border px-4 py-3">
                    <p className="text-xs text-muted-foreground">
                      Leave blank to use the standard amount.
                    </p>
                    {leaveTypes.map((lt) => (
                      <div key={lt.id} className="flex items-center justify-between gap-4">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="h-2.5 w-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: lt.color }}
                          />
                          <span className="text-sm truncate">{lt.name}</span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <Input
                            type="number"
                            min={0}
                            max={365}
                            className="w-20 h-8 text-center text-sm"
                            placeholder={String(lt.days_allowed)}
                            value={balanceOverrides[lt.id] ?? ''}
                            onChange={(e) => {
                              const val = e.target.value === '' ? undefined : Number(e.target.value)
                              setBalanceOverrides((prev) => {
                                const next = { ...prev }
                                if (val === undefined) {
                                  delete next[lt.id]
                                } else {
                                  next[lt.id] = val
                                }
                                return next
                              })
                            }}
                          />
                          <span className="text-xs text-muted-foreground w-8">days</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
              <Button type="submit" loading={isPending}>Add person</Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}

// ── Shared fields sub-component ────────────────────────────────────────────
interface FormFieldsProps {
  isEdit: boolean
  register: any
  errors: any
  setValue: any
  departments: { id: string; name: string }[]
  managers: Profile[]
  defaultValues: { role?: string; department_id?: string; manager_id?: string }
  serverError: string | null
  selectedApproverIds: string[]
  onApproverToggle: (id: string) => void
  eligibleApprovers: Profile[]
}

function FormFields({
  isEdit,
  register,
  errors,
  setValue,
  departments,
  managers,
  defaultValues,
  serverError,
  selectedApproverIds,
  onApproverToggle,
  eligibleApprovers,
}: FormFieldsProps) {
  return (
    <>
      {serverError && (
        <div role="alert" className="flex items-start gap-2 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{serverError}</span>
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="full_name">Full name</Label>
        <Input id="full_name" placeholder="Sam Taylor" {...register('full_name')} />
        {errors.full_name && (
          <p className="text-xs text-destructive">{errors.full_name.message}</p>
        )}
      </div>

      {!isEdit && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="email">Work email</Label>
            <Input
              id="email"
              type="email"
              placeholder="jane@example.com"
             
              {...register('email')}
            />
            {errors.email && (
              <p className="text-xs text-destructive">{errors.email.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="password">Temporary password</Label>
            <Input
              id="password"
              type="password"
              placeholder="Minimum 8 characters"
             
              {...register('password')}
            />
            {errors.password && (
              <p className="text-xs text-destructive">{errors.password.message}</p>
            )}
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-1.5">
        <Label>Role</Label>
        <Select
          defaultValue={defaultValues.role ?? 'user'}
          onValueChange={(value) => setValue('role', value)}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="user">Employee</SelectItem>
            <SelectItem value="approver">Manager · approves leave</SelectItem>
            <SelectItem value="viewer">Accounts / payroll · read-only reports</SelectItem>
            <SelectItem value="admin">Admin · full access</SelectItem>
          </SelectContent>
        </Select>
        {errors.role && <p className="text-xs text-destructive">{errors.role.message}</p>}
      </div>

      <div className="space-y-1.5">
        <Label>
          Department <span className="font-normal text-muted-foreground">(optional)</span>
        </Label>
        <Select
          defaultValue={defaultValues.department_id ?? 'none'}
          onValueChange={(value) => setValue('department_id', value)}
        >
          <SelectTrigger>
            <SelectValue placeholder="Select department" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">No department</SelectItem>
            {departments.map((d) => (
              <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      </div>

      <div className="space-y-1.5">
        <Label>
          Manager <span className="font-normal text-muted-foreground">(optional)</span>
        </Label>
        <Select
          defaultValue={defaultValues.manager_id ?? 'none'}
          onValueChange={(value) => setValue('manager_id', value)}
        >
          <SelectTrigger>
            <SelectValue placeholder="Select manager" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">No manager</SelectItem>
            {managers.map((u) => (
              <SelectItem key={u.id} value={u.id}>{u.full_name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Leave approvers */}
      <div className="space-y-2">
        <Label>Who approves their leave</Label>
        <p className="text-xs text-muted-foreground">
          Everyone ticked is notified when they request time off.
        </p>
        {eligibleApprovers.length === 0 ? (
          <p className="text-xs text-muted-foreground italic">
            No approvers or admins found. Create users with the Approver or Admin role first.
          </p>
        ) : (
          <div className="max-h-40 divide-y divide-border overflow-y-auto rounded-lg border border-border">
            {eligibleApprovers.map((u) => {
              const checked = selectedApproverIds.includes(u.id)
              return (
                <label
                  key={u.id}
                  className="flex items-center gap-3 px-3 py-2.5 cursor-pointer hover:bg-muted/50 transition-colors"
                >
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-input accent-primary"
                    checked={checked}
                    onChange={() => onApproverToggle(u.id)}
                  />
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-secondary text-[10px] font-semibold text-foreground">
                      {(u.full_name ?? '?').split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{u.full_name}</p>
                      <p className="text-xs text-muted-foreground capitalize">{u.role}</p>
                    </div>
                  </div>
                </label>
              )
            })}
          </div>
        )}
      </div>
    </>
  )
}
