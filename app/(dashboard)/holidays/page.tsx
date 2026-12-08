'use client'

import { useState } from 'react'
import { useHolidays, useCreateHoliday, useDeleteHoliday, useSyncHolidays } from '@/lib/hooks/use-holidays'
import { useAuth } from '@/lib/hooks/use-auth'
import { COUNTRIES } from '@/lib/countries'
import { ShutdownSection } from '@/components/holidays/ShutdownSection'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDate, pluralise } from '@/lib/utils'
import { Plus, Trash2, CalendarDays, Download } from 'lucide-react'
import { format } from 'date-fns'

export default function HolidaysPage() {
  const { profile } = useAuth()
  const { data: holidays = [], isLoading } = useHolidays()
  const createHoliday = useCreateHoliday()
  const deleteHoliday = useDeleteHoliday()
  const syncHolidays = useSyncHolidays()

  const [showAddForm, setShowAddForm] = useState(false)
  const [showSyncDialog, setShowSyncDialog] = useState(false)
  const [addForm, setAddForm] = useState({ name: '', date: '', description: '' })
  const [syncCountry, setSyncCountry] = useState('AU')
  const [syncYear, setSyncYear] = useState(new Date().getFullYear())
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null)

  // Admins and accounts manage holidays and company shutdowns
  const isAdmin = profile?.role === 'admin' || profile?.role === 'viewer'
  const today = format(new Date(), 'yyyy-MM-dd')
  const upcoming = holidays.filter((h) => h.date >= today)
  const past = holidays.filter((h) => h.date < today)

  const currentYear = new Date().getFullYear()
  const yearOptions = [currentYear - 1, currentYear, currentYear + 1]

  async function handleAdd() {
    if (!addForm.name || !addForm.date) return
    await createHoliday.mutateAsync({
      name: addForm.name,
      date: addForm.date,
      description: addForm.description || undefined,
    })
    setAddForm({ name: '', date: '', description: '' })
    setShowAddForm(false)
  }

  async function handleSync() {
    await syncHolidays.mutateAsync({ countryCode: syncCountry, year: syncYear })
    setShowSyncDialog(false)
  }

  return (
    <div className="max-w-3xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {isLoading ? ' ' : `${pluralise(upcoming.length, 'holiday')} coming up`}
        </p>
        {isAdmin && (
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setShowSyncDialog(true)}>
              <Download className="h-4 w-4" aria-hidden="true" />
              Import
            </Button>
            <Button onClick={() => setShowAddForm(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add holiday
            </Button>
          </div>
        )}
      </div>

      <ul className="surface-panel divide-y divide-border overflow-hidden">
        {isLoading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <li key={i} className="flex items-center gap-4 px-5 py-4">
              <Skeleton className="h-12 w-12 rounded-lg" />
              <Skeleton className="h-4 w-40" />
            </li>
          ))
        ) : upcoming.length === 0 ? (
          <li className="flex flex-col items-center px-6 py-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-secondary">
              <CalendarDays className="h-5 w-5 text-primary" aria-hidden="true" />
            </div>
            <p className="mt-4 text-sm text-muted-foreground">No upcoming public holidays.</p>
            {isAdmin && (
              <Button variant="link" className="mt-1 h-auto p-0" onClick={() => setShowSyncDialog(true)}>
                Import your country&apos;s holidays
              </Button>
            )}
          </li>
        ) : (
          upcoming.map((holiday) => (
            <HolidayRow
              key={holiday.id}
              holiday={holiday}
              isAdmin={isAdmin}
              onDelete={() => setDeleteTarget(holiday)}
            />
          ))
        )}
      </ul>

      {past.length > 0 && (
        <details className="group">
          <summary className="cursor-pointer list-none text-sm text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
            <span className="group-open:hidden">Show {pluralise(past.length, 'past holiday')}</span>
            <span className="hidden group-open:inline">Hide past holidays</span>
          </summary>
          <ul className="surface-panel mt-3 divide-y divide-border overflow-hidden opacity-70">
            {[...past].reverse().map((holiday) => (
              <HolidayRow
                key={holiday.id}
                holiday={holiday}
                isAdmin={isAdmin}
                onDelete={() => setDeleteTarget(holiday)}
              />
            ))}
          </ul>
        </details>
      )}

      {isAdmin && <ShutdownSection />}

      <Dialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Remove {deleteTarget?.name}?</DialogTitle>
            <DialogDescription>It will count as a normal working day in leave calculations.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Keep it
            </Button>
            <Button
              variant="destructive"
              loading={deleteHoliday.isPending}
              onClick={async () => {
                if (!deleteTarget) return
                await deleteHoliday.mutateAsync(deleteTarget.id)
                setDeleteTarget(null)
              }}
            >
              Remove
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Auto-populate Dialog ── */}
      <Dialog open={showSyncDialog} onOpenChange={setShowSyncDialog}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Import public holidays</DialogTitle>
            <DialogDescription>Pulls the official list for a country and year.</DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="h-country">Country</Label>
              <Select value={syncCountry} onValueChange={setSyncCountry}>
                <SelectTrigger id="h-country">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="max-h-60">
                  {COUNTRIES.map((c) => (
                    <SelectItem key={c.code} value={c.code}>
                      {c.name} ({c.code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="h-year">Year</Label>
              <Select
                value={String(syncYear)}
                onValueChange={(v) => setSyncYear(parseInt(v))}
              >
                <SelectTrigger id="h-year">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {yearOptions.map((y) => (
                    <SelectItem key={y} value={String(y)}>
                      {y} {y === currentYear ? '(current)' : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <p className="rounded-lg bg-amber-50 px-3.5 py-3 text-sm text-amber-900">
              This replaces every holiday in {syncYear}, including ones you added by hand.
            </p>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowSyncDialog(false)}>
              Cancel
            </Button>
            <Button loading={syncHolidays.isPending} onClick={handleSync}>
              Import {syncYear}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Add Manually Dialog ── */}
      <Dialog open={showAddForm} onOpenChange={setShowAddForm}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Add a public holiday</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="h-name">Name</Label>
              <Input
                id="h-name"
                placeholder="e.g. Melbourne Cup Day"
               
                value={addForm.name}
                onChange={(e) => setAddForm({ ...addForm, name: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="h-date">Date</Label>
              <Input
                id="h-date"
                type="date"
                value={addForm.date}
                onChange={(e) => setAddForm({ ...addForm, date: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="h-desc">
                Note <span className="font-normal text-muted-foreground">(optional)</span>
              </Label>
              <Input
                id="h-desc"
                placeholder="e.g. Victoria only"
               
                value={addForm.description}
                onChange={(e) => setAddForm({ ...addForm, description: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddForm(false)}>Cancel</Button>
            <Button
              onClick={handleAdd}
              loading={createHoliday.isPending}
              disabled={!addForm.name || !addForm.date}
            >
              Add holiday
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

interface HolidayRowProps {
  holiday: { id: string; name: string; date: string; description: string | null }
  isAdmin: boolean
  onDelete: () => void
}

function HolidayRow({ holiday, isAdmin, onDelete }: HolidayRowProps) {
  return (
    <li className="flex items-center gap-4 px-5 py-3.5">
      <div
        className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-lg border border-border bg-card"
        aria-hidden="true"
      >
        <span className="text-[10px] font-medium uppercase leading-none text-muted-foreground">
          {formatDate(holiday.date, 'MMM')}
        </span>
        <span className="mt-1 text-lg font-semibold leading-none text-foreground">{formatDate(holiday.date, 'd')}</span>
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-foreground">{holiday.name}</p>
        <p className="truncate text-sm text-muted-foreground">
          {formatDate(holiday.date, 'EEEE d MMMM yyyy')}
          {holiday.description && <> · {holiday.description}</>}
        </p>
      </div>
      {isAdmin && (
        <button
          type="button"
          onClick={onDelete}
          aria-label={`Remove ${holiday.name}`}
          className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      )}
    </li>
  )
}
