'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { endOfMonth, endOfWeek, startOfMonth, startOfWeek, subMonths, subWeeks } from 'date-fns'
import { BarChart2, Download } from 'lucide-react'
import { useAuth } from '@/lib/hooks/use-auth'
import { useAllBalances, useLeaveReport, type LeaveReportFilters } from '@/lib/hooks/use-leaves'
import { useLeaveTypes } from '@/lib/hooks/use-leave-types'
import { useUsers } from '@/lib/hooks/use-users'
import { buildLeaveReport } from '@/lib/leave-insights'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PersonFilter } from '@/components/reports/PersonFilter'
import { LeaveStatusBadge } from '@/components/leaves/LeaveStatusBadge'
import { cn, financialYear, formatDate, formatFinancialYear, pluralise, todayISO } from '@/lib/utils'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

type View = 'summary' | 'leave' | 'balances'
const VIEWS: { value: View; label: string }[] = [
  { value: 'summary', label: 'Summary' },
  { value: 'leave', label: 'Each leave' },
  { value: 'balances', label: 'Balances' },
]

const monthRange = (d: Date) => ({ startDate: todayISO(startOfMonth(d)), endDate: todayISO(endOfMonth(d)) })
// Weeks run Monday–Sunday
const weekRange = (d: Date) => ({
  startDate: todayISO(startOfWeek(d, { weekStartsOn: 1 })),
  endDate: todayISO(endOfWeek(d, { weekStartsOn: 1 })),
})
const PRESETS = [
  { label: 'This week', range: () => weekRange(new Date()) },
  { label: 'Last week', range: () => weekRange(subWeeks(new Date(), 1)) },
  { label: 'This month', range: () => monthRange(new Date()) },
  { label: 'Last month', range: () => monthRange(subMonths(new Date(), 1)) },
]

/** Quote every cell and defuse spreadsheet formulas (=, +, -, @) from user-entered names. */
function downloadCsv(filename: string, rows: (string | number)[][]) {
  const cell = (v: string | number) => {
    const s = String(v)
    return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`
  }
  const blob = new Blob([rows.map((r) => r.map(cell).join(',')).join('\n')], { type: 'text/csv' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

const th = 'px-4 py-3 text-xs font-medium text-muted-foreground'

export default function ReportsPage() {
  const router = useRouter()
  const { profile, loading, canViewReports } = useAuth()

  const [view, setView] = useState<View>('summary')
  const [filters, setFilters] = useState<LeaveReportFilters>({ status: 'approved', ...monthRange(new Date()) })

  useEffect(() => {
    if (!loading && !canViewReports) router.replace('/dashboard')
  }, [loading, canViewReports, router])

  const balanceYear = financialYear(filters.endDate ?? todayISO())
  const { data: leaves = [], isLoading: leavesLoading } = useLeaveReport(filters)
  const { data: balances = [], isLoading: balancesLoading } = useAllBalances(balanceYear, filters.userId)
  const { data: leaveTypes = [] } = useLeaveTypes(true)
  const { data: users = [] } = useUsers()

  const report = useMemo(() => buildLeaveReport(leaves), [leaves])

  const typeNames = useMemo(() => {
    const seen = new Set<string>()
    report.forEach((row) => Object.keys(row.byType).forEach((t) => seen.add(t)))
    const ordered = leaveTypes.map((lt) => lt.name).filter((n) => seen.has(n))
    seen.forEach((n) => { if (!ordered.includes(n)) ordered.push(n) })
    return ordered
  }, [report, leaveTypes])

  // One row per person, one "left / total" cell per leave type
  const balanceTypes = useMemo(
    () => leaveTypes.filter((lt) => balances.some((b) => b.leave_type_id === lt.id)),
    [leaveTypes, balances]
  )
  const balanceRows = useMemo(() => {
    const map = new Map<string, { id: string; name: string; department: string | null; byType: Record<string, { left: number; total: number }> }>()
    for (const b of balances) {
      if (b.user?.is_active === false) continue
      const row = map.get(b.user_id) ?? { id: b.user_id, name: b.user?.full_name ?? 'Unknown', department: b.user?.department?.name ?? null, byType: {} }
      row.byType[b.leave_type_id] = { left: Math.max(b.total_days - b.used_days, 0), total: b.total_days }
      map.set(b.user_id, row)
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name))
  }, [balances])

  const totalDays = report.reduce((s, r) => s + r.total, 0)
  const activePreset = PRESETS.find((p) => {
    const r = p.range()
    return r.startDate === filters.startDate && r.endDate === filters.endDate
  })?.label
  const periodSlug = `${filters.startDate ?? 'start'}_to_${filters.endDate ?? 'now'}`

  function exportCsv() {
    if (view === 'summary') {
      downloadCsv(`leave-summary_${periodSlug}.csv`, [
        ['Employee', 'Department', ...typeNames, 'Total days'],
        ...report.map((r) => [r.fullName, r.department ?? '', ...typeNames.map((t) => r.byType[t] ?? 0), r.total]),
      ])
    } else if (view === 'leave') {
      downloadCsv(`leave-list_${periodSlug}.csv`, [
        ['Employee', 'Department', 'Leave type', 'From', 'To', 'Days in period', 'Status'],
        ...leaves.map((l) => [
          l.user?.full_name ?? '',
          (l.user as { department?: { name: string } } | undefined)?.department?.name ?? '',
          l.leave_type?.name ?? '',
          l.start_date,
          l.end_date,
          l.total_days,
          l.status,
        ]),
      ])
    } else {
      downloadCsv(`leave-balances_FY${balanceYear}-${String((balanceYear + 1) % 100).padStart(2, '0')}.csv`, [
        ['Employee', 'Department', ...balanceTypes.flatMap((t) => [`${t.name} left`, `${t.name} allowance`])],
        ...balanceRows.map((r) => [
          r.name,
          r.department ?? '',
          ...balanceTypes.flatMap((t) => [r.byType[t.id]?.left ?? '', r.byType[t.id]?.total ?? '']),
        ]),
      ])
    }
  }

  if (loading || !profile || !canViewReports) return null

  const isLoading = view === 'balances' ? balancesLoading : leavesLoading
  const isEmpty = view === 'balances' ? balanceRows.length === 0 : report.length === 0

  return (
    <div className="space-y-4">
      {/* View + period */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 rounded-full bg-secondary p-1" role="tablist" aria-label="Report view">
          {VIEWS.map((v) => (
            <button
              key={v.value}
              role="tab"
              aria-selected={view === v.value}
              onClick={() => setView(v.value)}
              className={cn(
                'rounded-full px-4 py-1.5 text-sm transition-colors',
                view === v.value ? 'bg-card font-medium text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {v.label}
            </button>
          ))}
        </div>
        <Button variant="outline" onClick={exportCsv} disabled={isEmpty}>
          <Download className="h-4 w-4" aria-hidden="true" />
          Export CSV
        </Button>
      </div>

      <div className="surface-panel flex flex-col gap-3 p-4 lg:flex-row lg:items-end">
        <div className={cn('grid flex-1 grid-cols-2 gap-3', view === 'balances' ? 'lg:grid-cols-4' : 'lg:grid-cols-5')}>
          {view !== 'balances' && (
            <>
              <div className="col-span-2 space-y-1.5 lg:col-span-1">
                <Label htmlFor="r-period" className="text-xs text-muted-foreground">Period</Label>
                <Select
                  value={activePreset ?? 'custom'}
                  onValueChange={(v) => {
                    const preset = PRESETS.find((p) => p.label === v)
                    if (preset) setFilters((f) => ({ ...f, ...preset.range() }))
                  }}
                >
                  <SelectTrigger id="r-period">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PRESETS.map((p) => (
                      <SelectItem key={p.label} value={p.label}>{p.label}</SelectItem>
                    ))}
                    {/* Shown when the dates are picked by hand */}
                    <SelectItem value="custom" disabled={!!activePreset}>Custom dates</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="r-from" className="text-xs text-muted-foreground">From</Label>
                <Input
                  id="r-from"
                  type="date"
                  value={filters.startDate ?? ''}
                  onChange={(e) => setFilters((f) => ({ ...f, startDate: e.target.value || undefined }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="r-to" className="text-xs text-muted-foreground">To</Label>
                <Input
                  id="r-to"
                  type="date"
                  value={filters.endDate ?? ''}
                  onChange={(e) => setFilters((f) => ({ ...f, endDate: e.target.value || undefined }))}
                />
              </div>
            </>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="r-person" className="text-xs text-muted-foreground">Person</Label>
            <PersonFilter
              id="r-person"
              people={users}
              value={filters.userId}
              onChange={(userId) => setFilters((f) => ({ ...f, userId }))}
            />
          </div>
          {view !== 'balances' && (
            <div className="space-y-1.5">
              <Label htmlFor="r-status" className="text-xs text-muted-foreground">Status</Label>
              <Select
                value={filters.status ?? 'approved'}
                onValueChange={(v) => setFilters((f) => ({ ...f, status: v as LeaveReportFilters['status'] }))}
              >
                <SelectTrigger id="r-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="approved">Approved</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="all">Any status</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
        </div>
      </div>

      <p className="text-sm text-muted-foreground">
        {view === 'balances' ? (
          <>Balances for {formatFinancialYear(balanceYear)} (1 Jul – 30 Jun), as of today.</>
        ) : (
          <>
            <span className="font-medium text-foreground">{pluralise(totalDays, 'working day')}</span> of leave
            {filters.startDate || filters.endDate ? (
              <>
                {' '}between {filters.startDate ? formatDate(filters.startDate, 'd MMM yyyy') : 'the start'} and{' '}
                {filters.endDate ? formatDate(filters.endDate, 'd MMM yyyy') : 'now'}
              </>
            ) : null}
            . Leave crossing the period edge only counts the days inside it.
          </>
        )}
      </p>

      <section className="surface-panel overflow-hidden">
        {isLoading ? (
          <div className="flex items-center justify-center py-16 text-sm text-muted-foreground">Loading…</div>
        ) : isEmpty ? (
          <div className="flex flex-col items-center px-6 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-secondary">
              <BarChart2 className="h-5 w-5 text-primary" aria-hidden="true" />
            </div>
            <p className="mt-4 text-sm text-muted-foreground">Nothing matches these filters.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            {view === 'summary' && (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/40">
                    <th className={cn(th, 'text-left')}>Employee</th>
                    <th className={cn(th, 'text-left')}>Department</th>
                    {typeNames.map((type) => <th key={type} className={cn(th, 'text-right')}>{type}</th>)}
                    <th className={cn(th, 'text-right')}>Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {report.map((row) => (
                    <tr key={row.userId} className="transition-colors hover:bg-muted/50">
                      <td className="px-4 py-3 font-medium text-foreground">{row.fullName}</td>
                      <td className="px-4 py-3 text-muted-foreground">{row.department ?? '—'}</td>
                      {typeNames.map((type) => (
                        <td key={type} className="px-4 py-3 text-right tabular-nums text-foreground/80">
                          {row.byType[type] ?? <span className="text-muted-foreground/60">—</span>}
                        </td>
                      ))}
                      <td className="px-4 py-3 text-right font-semibold tabular-nums text-foreground">{row.total}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-border bg-muted/40">
                    <td colSpan={2} className="px-4 py-3 text-xs font-medium text-muted-foreground">Total</td>
                    {typeNames.map((type) => (
                      <td key={type} className="px-4 py-3 text-right font-semibold tabular-nums text-foreground/80">
                        {report.reduce((s, r) => s + (r.byType[type] ?? 0), 0)}
                      </td>
                    ))}
                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-foreground">{totalDays}</td>
                  </tr>
                </tfoot>
              </table>
            )}

            {view === 'leave' && (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/40">
                    <th className={cn(th, 'text-left')}>Employee</th>
                    <th className={cn(th, 'text-left')}>Leave type</th>
                    <th className={cn(th, 'text-left')}>Dates</th>
                    <th className={cn(th, 'text-right')}>Days in period</th>
                    <th className={cn(th, 'text-left')}>Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {leaves.map((l) => (
                    <tr key={l.id} className="transition-colors hover:bg-muted/50">
                      <td className="px-4 py-3 font-medium text-foreground">{l.user?.full_name}</td>
                      <td className="px-4 py-3 text-foreground/80">{l.leave_type?.name}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                        {formatDate(l.start_date, 'd MMM')} – {formatDate(l.end_date, 'd MMM yyyy')}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-foreground">{l.total_days}</td>
                      <td className="px-4 py-3"><LeaveStatusBadge status={l.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {view === 'balances' && (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/40">
                    <th className={cn(th, 'text-left')}>Employee</th>
                    <th className={cn(th, 'text-left')}>Department</th>
                    {balanceTypes.map((t) => <th key={t.id} className={cn(th, 'text-right')}>{t.name}</th>)}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {balanceRows.map((row) => (
                    <tr key={row.id} className="transition-colors hover:bg-muted/50">
                      <td className="px-4 py-3 font-medium text-foreground">{row.name}</td>
                      <td className="px-4 py-3 text-muted-foreground">{row.department ?? '—'}</td>
                      {balanceTypes.map((t) => {
                        const b = row.byType[t.id]
                        return (
                          <td key={t.id} className="whitespace-nowrap px-4 py-3 text-right tabular-nums">
                            {b ? (
                              <>
                                <span className="font-medium text-foreground">{b.left}</span>
                                <span className="text-muted-foreground"> / {b.total}</span>
                              </>
                            ) : (
                              <span className="text-muted-foreground/60">—</span>
                            )}
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </section>
    </div>
  )
}
