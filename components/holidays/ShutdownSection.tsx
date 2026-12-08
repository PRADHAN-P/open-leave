'use client'

import { useMemo, useState } from 'react'
import { parseISO } from 'date-fns'
import { Plus, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useBookShutdown, useCancelShutdown, useShutdowns, type Shutdown } from '@/lib/hooks/use-shutdowns'
import { useLeaveTypes } from '@/lib/hooks/use-leave-types'
import { useUsers } from '@/lib/hooks/use-users'
import { useHolidays } from '@/lib/hooks/use-holidays'
import { calculateBusinessDays, formatDate, pluralise } from '@/lib/utils'

const thisYear = new Date().getFullYear()
const blankForm = () => ({
  name: 'Christmas shutdown',
  from: `${thisYear}-12-24`,
  to: `${thisYear + 1}-01-02`,
  leaveTypeId: '',
})

/** Company shutdown (e.g. Christmas): books approved leave for the people you tick. Admins + accounts. */
export function ShutdownSection() {
  const { data: shutdowns = [] } = useShutdowns()
  const { data: leaveTypes = [] } = useLeaveTypes(true)
  const { data: users = [] } = useUsers()
  const { data: holidaysThisYear = [] } = useHolidays(thisYear)
  const { data: holidaysNextYear = [] } = useHolidays(thisYear + 1)
  const book = useBookShutdown()
  const cancel = useCancelShutdown()

  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(blankForm)
  const [excluded, setExcluded] = useState<Set<string>>(new Set())
  const [search, setSearch] = useState('')
  const [undoTarget, setUndoTarget] = useState<Shutdown | null>(null)

  const people = useMemo(() => users.filter((u) => u.is_active !== false), [users])
  const shown = search.trim()
    ? people.filter((p) => p.full_name?.toLowerCase().includes(search.trim().toLowerCase()))
    : people
  const selectedIds = people.filter((p) => !excluded.has(p.id)).map((p) => p.id)

  const leaveTypeId = form.leaveTypeId || leaveTypes.find((t) => t.name === 'Annual Leave')?.id || leaveTypes[0]?.id || ''
  const workingDays =
    form.from && form.to && form.from <= form.to
      ? calculateBusinessDays(parseISO(form.from), parseISO(form.to), [...holidaysThisYear, ...holidaysNextYear])
      : 0

  function openDialog() {
    setForm(blankForm())
    setExcluded(new Set())
    setSearch('')
    setOpen(true)
  }

  function toggle(id: string) {
    setExcluded((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  async function submit() {
    await book.mutateAsync({ name: form.name.trim(), leaveTypeId, from: form.from, to: form.to, userIds: selectedIds })
    setOpen(false)
  }

  return (
    <section className="space-y-3 pt-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-medium text-foreground">Company shutdowns</h3>
          <p className="text-sm text-muted-foreground">Book leave for the team when the office closes, like Christmas.</p>
        </div>
        <Button variant="outline" onClick={openDialog}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Book a shutdown
        </Button>
      </div>

      {shutdowns.length > 0 && (
        <ul className="surface-panel divide-y divide-border overflow-hidden">
          {shutdowns.map((s) => (
            <li key={s.id} className="flex items-center gap-4 px-5 py-3.5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-foreground">{s.name}</p>
                <p className="truncate text-sm text-muted-foreground">
                  {formatDate(s.start_date, 'd MMM')} – {formatDate(s.end_date, 'd MMM yyyy')} ·{' '}
                  {s.people === 1 ? '1 person' : `${s.people} people`}
                </p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setUndoTarget(s)}>
                Undo
              </Button>
            </li>
          ))}
        </ul>
      )}

      {/* Book */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Book a company shutdown</DialogTitle>
            <DialogDescription>
              Approved leave is booked for everyone ticked. Weekends and public holidays aren&apos;t counted.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="sd-name">Name</Label>
              <Input id="sd-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="sd-from">From</Label>
                <Input id="sd-from" type="date" value={form.from} onChange={(e) => setForm({ ...form, from: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sd-to">To</Label>
                <Input id="sd-to" type="date" min={form.from} value={form.to} onChange={(e) => setForm({ ...form, to: e.target.value })} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sd-type">Take it from</Label>
              <Select value={leaveTypeId} onValueChange={(v) => setForm({ ...form, leaveTypeId: v })}>
                <SelectTrigger id="sd-type">
                  <SelectValue placeholder="Choose a leave type" />
                </SelectTrigger>
                <SelectContent>
                  {leaveTypes.map((t) => (
                    <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label>Who</Label>
                <div className="flex gap-3 text-xs">
                  <button type="button" className="text-primary hover:underline" onClick={() => setExcluded(new Set())}>
                    Everyone
                  </button>
                  <button
                    type="button"
                    className="text-primary hover:underline"
                    onClick={() => setExcluded(new Set(people.map((p) => p.id)))}
                  >
                    No one
                  </button>
                </div>
              </div>
              <div className="rounded-lg border border-input">
                <div className="flex items-center gap-2 border-b border-border px-3">
                  <Search className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search people"
                    aria-label="Search people"
                    className="h-9 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                  />
                </div>
                <ul className="max-h-48 overflow-y-auto p-1">
                  {shown.map((p) => (
                    <li key={p.id}>
                      <label className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-sm hover:bg-secondary">
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-[hsl(var(--primary))]"
                          checked={!excluded.has(p.id)}
                          onChange={() => toggle(p.id)}
                        />
                        {p.full_name}
                      </label>
                    </li>
                  ))}
                  {shown.length === 0 && <li className="px-2 py-1.5 text-sm text-muted-foreground">No one matches.</li>}
                </ul>
              </div>
            </div>

            <p className="rounded-lg bg-secondary px-3.5 py-3 text-sm text-foreground" aria-live="polite">
              {workingDays === 0 ? (
                <span className="text-muted-foreground">Those dates have no working days to book.</span>
              ) : (
                <>
                  <span className="font-medium">{pluralise(workingDays, 'working day')}</span> each for{' '}
                  {selectedIds.length === 1 ? '1 person' : `${selectedIds.length} people`}. Anyone already on leave in
                  these dates is skipped.
                </>
              )}
            </p>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button
              loading={book.isPending}
              disabled={!form.name.trim() || !leaveTypeId || workingDays === 0 || selectedIds.length === 0}
              onClick={submit}
            >
              Book for {selectedIds.length === 1 ? '1 person' : `${selectedIds.length} people`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Undo */}
      <Dialog open={!!undoTarget} onOpenChange={(o) => !o && setUndoTarget(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Undo {undoTarget?.name}?</DialogTitle>
            <DialogDescription>
              Cancels this leave for {undoTarget?.people === 1 ? '1 person' : `${undoTarget?.people} people`} and gives
              their days back.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setUndoTarget(null)}>Keep it</Button>
            <Button
              variant="destructive"
              loading={cancel.isPending}
              onClick={async () => {
                if (!undoTarget) return
                await cancel.mutateAsync(undoTarget.id)
                setUndoTarget(null)
              }}
            >
              Undo shutdown
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}
