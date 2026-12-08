'use client'

import { useState } from 'react'
import { redirect } from 'next/navigation'
import { Plus } from 'lucide-react'
import { useLeaveTypes, useCreateLeaveType, useUpdateLeaveType } from '@/lib/hooks/use-leave-types'
import { useAuth } from '@/lib/hooks/use-auth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { cn, pluralise } from '@/lib/utils'
import type { LeaveType } from '@/lib/types'

const PRESET_COLORS = ['#0569FF', '#6366F1', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#6B7280']

const defaultForm = { name: '', days_allowed: 0, color: PRESET_COLORS[0], is_active: true }

export default function LeaveTypesPage() {
  const { profile } = useAuth()
  const { data: leaveTypes = [], isLoading } = useLeaveTypes()
  const createType = useCreateLeaveType()
  const updateType = useUpdateLeaveType()

  const [showForm, setShowForm] = useState(false)
  const [editType, setEditType] = useState<LeaveType | null>(null)
  const [form, setForm] = useState(defaultForm)

  if (profile && profile.role !== 'admin') {
    redirect('/dashboard')
  }

  function openCreate() {
    setEditType(null)
    setForm(defaultForm)
    setShowForm(true)
  }

  function openEdit(type: LeaveType) {
    setEditType(type)
    setForm({ name: type.name, days_allowed: type.days_allowed, color: type.color, is_active: type.is_active })
    setShowForm(true)
  }

  async function handleSubmit() {
    if (!form.name.trim() || form.days_allowed <= 0) return
    const values = { ...form, name: form.name.trim() }
    if (editType) {
      await updateType.mutateAsync({ id: editType.id, ...values })
    } else {
      await createType.mutateAsync(values)
    }
    setShowForm(false)
  }

  const sorted = [...leaveTypes].sort(
    (a, b) => Number(b.is_active) - Number(a.is_active) || a.name.localeCompare(b.name)
  )

  return (
    <div className="max-w-3xl space-y-4">
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm text-muted-foreground">
          {isLoading ? ' ' : pluralise(leaveTypes.length, 'leave type')}
        </p>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          New leave type
        </Button>
      </div>

      <ul className="surface-panel divide-y divide-border overflow-hidden">
        {isLoading
          ? Array.from({ length: 5 }).map((_, i) => (
              <li key={i} className="px-5 py-4">
                <Skeleton className="h-5 w-48" />
              </li>
            ))
          : sorted.map((type) => (
              <li key={type.id}>
                <button
                  type="button"
                  onClick={() => openEdit(type)}
                  className="flex w-full items-center gap-4 px-5 py-4 text-left transition-colors hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none"
                >
                  <span
                    className={cn('h-3 w-3 shrink-0 rounded-full', !type.is_active && 'opacity-40')}
                    style={{ backgroundColor: type.color }}
                    aria-hidden="true"
                  />
                  <span className={cn('flex-1 truncate text-sm font-medium', type.is_active ? 'text-foreground' : 'text-muted-foreground')}>
                    {type.name}
                  </span>
                  {!type.is_active && (
                    <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs text-muted-foreground">Turned off</span>
                  )}
                  <span className="w-28 text-right text-sm tabular-nums text-muted-foreground">
                    {pluralise(type.days_allowed, 'day')} a year
                  </span>
                  <span className="text-sm text-primary">Edit</span>
                </button>
              </li>
            ))}
        {!isLoading && leaveTypes.length === 0 && (
          <li className="px-5 py-12 text-center text-sm text-muted-foreground">
            No leave types yet. Add one so people can request time off.
          </li>
        )}
      </ul>

      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editType ? 'Edit leave type' : 'New leave type'}</DialogTitle>
          </DialogHeader>

          <div className="space-y-5">
            <div className="space-y-1.5">
              <Label htmlFor="lt-name">Name</Label>
              <Input
                id="lt-name"
                placeholder="e.g. Annual Leave"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lt-days">Days per year</Label>
              <Input
                id="lt-days"
                type="number"
                min={1}
                max={365}
                placeholder="20"
                value={form.days_allowed || ''}
                onChange={(e) => setForm({ ...form, days_allowed: parseInt(e.target.value) || 0 })}
              />
            </div>

            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Colour</legend>
              <div className="flex flex-wrap gap-2">
                {PRESET_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setForm({ ...form, color })}
                    aria-label={`Colour ${color}`}
                    aria-pressed={form.color === color}
                    className="h-8 w-8 rounded-full ring-offset-2 ring-offset-background transition-shadow"
                    style={{
                      backgroundColor: color,
                      boxShadow: form.color === color ? `0 0 0 2px hsl(var(--background)), 0 0 0 4px ${color}` : undefined,
                    }}
                  />
                ))}
              </div>
            </fieldset>

            {editType && (
              <label className="flex cursor-pointer items-center justify-between gap-4 rounded-lg border border-border px-4 py-3">
                <span>
                  <span className="block text-sm font-medium">Available to request</span>
                  <span className="block text-xs text-muted-foreground">Turn off to hide it from the request form</span>
                </span>
                <input
                  type="checkbox"
                  role="switch"
                  checked={form.is_active}
                  onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                  className="peer sr-only"
                />
                <span
                  aria-hidden="true"
                  className={cn(
                    'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2',
                    form.is_active ? 'bg-primary' : 'bg-input'
                  )}
                >
                  <span
                    className={cn(
                      'inline-block h-5 w-5 rounded-full bg-white shadow transition-transform',
                      form.is_active ? 'translate-x-[22px]' : 'translate-x-0.5'
                    )}
                  />
                </span>
              </label>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowForm(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              loading={createType.isPending || updateType.isPending}
              disabled={!form.name.trim() || form.days_allowed <= 0}
            >
              {editType ? 'Save' : 'Add leave type'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
