'use client'

import { useState } from 'react'
import { Check, ChevronDown, Search } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

interface Person {
  id: string
  full_name: string
}

interface PersonFilterProps {
  id?: string
  people: Person[]
  value?: string
  onChange: (id: string | undefined) => void
}

/** Searchable "Everyone / one person" picker. */
export function PersonFilter({ id, people, value, onChange }: PersonFilterProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')

  const q = query.trim().toLowerCase()
  const matches = q ? people.filter((p) => p.full_name?.toLowerCase().includes(q)) : people
  const selected = people.find((p) => p.id === value)

  function pick(next: string | undefined) {
    onChange(next)
    setOpen(false)
    setQuery('')
  }

  const option = (key: string, label: string, active: boolean, onSelect: () => void) => (
    <li key={key}>
      <button
        type="button"
        role="option"
        aria-selected={active}
        onClick={onSelect}
        className="flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-sm hover:bg-secondary focus:bg-secondary focus:outline-none"
      >
        <span className="truncate">{label}</span>
        {active && <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />}
      </button>
    </li>
  )

  return (
    <Popover open={open} onOpenChange={(o) => { setOpen(o); if (!o) setQuery('') }}>
      <PopoverTrigger
        id={id}
        className="flex h-10 w-full items-center justify-between whitespace-nowrap rounded-lg border border-input bg-card px-3 py-2 text-sm focus:border-ring focus:outline-none focus:ring-4 focus:ring-ring/15"
      >
        <span className="truncate">{selected?.full_name ?? 'Everyone'}</span>
        <ChevronDown className="h-4 w-4 shrink-0 opacity-50" aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[--radix-popover-trigger-width] min-w-56 p-1.5">
        <div className="flex items-center gap-2 border-b border-border px-2 pb-1.5">
          <Search className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && matches[0]) {
                e.preventDefault()
                pick(matches[0].id)
              }
            }}
            placeholder="Search people"
            aria-label="Search people"
            className="h-8 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
        </div>
        <ul role="listbox" className="mt-1 max-h-64 overflow-y-auto">
          {!q && option('all', 'Everyone', !value, () => pick(undefined))}
          {matches.map((p) => option(p.id, p.full_name, p.id === value, () => pick(p.id)))}
          {matches.length === 0 && <li className="px-2.5 py-2 text-sm text-muted-foreground">No one matches.</li>}
        </ul>
      </PopoverContent>
    </Popover>
  )
}
