'use client'

import { useState } from 'react'
import { useUsers } from '@/lib/hooks/use-users'
import { useAuth } from '@/lib/hooks/use-auth'
import { UserTable } from '@/components/users/UserTable'
import { UserForm } from '@/components/users/UserForm'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Search, UserPlus } from 'lucide-react'
import { redirect } from 'next/navigation'

export default function UsersPage() {
  const { profile } = useAuth()
  const { data: users = [], isLoading } = useUsers()
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('all')
  const [showCreateForm, setShowCreateForm] = useState(false)

  if (profile && !['admin', 'viewer'].includes(profile.role)) {
    redirect('/dashboard')
  }

  const isReadOnly = profile?.role === 'viewer'

  const filtered = users.filter((u) => {
    const matchesSearch =
      !search ||
      u.full_name.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase())
    const matchesRole = roleFilter === 'all' || u.role === roleFilter
    return matchesSearch && matchesRole
  })

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            placeholder="Search name or email"
            aria-label="Search people"
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select value={roleFilter} onValueChange={setRoleFilter}>
          <SelectTrigger className="sm:w-40" aria-label="Filter by role">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All roles</SelectItem>
            <SelectItem value="admin">Admin</SelectItem>
            <SelectItem value="approver">Manager</SelectItem>
            <SelectItem value="viewer">Accounts</SelectItem>
            <SelectItem value="user">Employee</SelectItem>
          </SelectContent>
        </Select>
        <p className="text-sm text-muted-foreground sm:ml-auto">
          {filtered.length === users.length
            ? `${users.length} ${users.length === 1 ? 'person' : 'people'}`
            : `${filtered.length} of ${users.length}`}
        </p>
        {!isReadOnly && (
          <Button onClick={() => setShowCreateForm(true)}>
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            Add person
          </Button>
        )}
      </div>

      <UserTable users={filtered} loading={isLoading} readOnly={isReadOnly} />

      <UserForm key={String(showCreateForm)} open={showCreateForm} onClose={() => setShowCreateForm(false)} />
    </div>
  )
}
