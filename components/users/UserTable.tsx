'use client'

import { useState } from 'react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { UserForm } from './UserForm'
import { useDeactivateUser } from '@/lib/hooks/use-users'
import { getInitials, formatDate } from '@/lib/utils'
import type { Profile } from '@/lib/types'
import { MoreHorizontal, Pencil, UserCheck, UserX } from 'lucide-react'

export const ROLE_LABELS: Record<string, string> = {
  admin: 'Admin',
  approver: 'Manager',
  viewer: 'Accounts',
  user: 'Employee',
}

interface UserTableProps {
  users: Profile[]
  loading?: boolean
  readOnly?: boolean
}

export function UserTable({ users, loading, readOnly }: UserTableProps) {
  const [editUser, setEditUser] = useState<Profile | null>(null)
  const deactivate = useDeactivateUser()

  if (loading) {
    return (
      <div className="surface-panel divide-y divide-border">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex items-center gap-3 px-4 py-3.5">
            <Skeleton className="h-9 w-9 rounded-full" />
            <Skeleton className="h-4 w-48" />
          </div>
        ))}
      </div>
    )
  }

  if (users.length === 0) {
    return (
      <div className="surface-panel px-6 py-12 text-center text-sm text-muted-foreground">
        No one matches that search.
      </div>
    )
  }

  return (
    <>
      <div className="surface-panel overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Name</TableHead>
              <TableHead>Role</TableHead>
              <TableHead className="hidden md:table-cell">Department</TableHead>
              <TableHead className="hidden md:table-cell">Manager</TableHead>
              <TableHead className="hidden lg:table-cell">Joined</TableHead>
              {!readOnly && <TableHead className="w-12" />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.map((user) => (
              <TableRow key={user.id} className={!user.is_active ? 'text-muted-foreground' : undefined}>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <Avatar className="h-9 w-9">
                      <AvatarImage src={user.avatar_url ?? undefined} />
                      <AvatarFallback className="bg-secondary text-xs font-medium text-foreground">
                        {getInitials(user.full_name)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 text-sm font-medium">
                        <span className="truncate">{user.full_name}</span>
                        {!user.is_active && (
                          <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs font-normal text-muted-foreground">
                            Deactivated
                          </span>
                        )}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                    </div>
                  </div>
                </TableCell>
                <TableCell className="text-sm">{ROLE_LABELS[user.role] ?? user.role}</TableCell>
                <TableCell className="hidden text-sm text-muted-foreground md:table-cell">
                  {(user as Profile & { department?: { name: string } }).department?.name ?? '—'}
                </TableCell>
                <TableCell className="hidden text-sm text-muted-foreground md:table-cell">
                  {(user as Profile & { manager?: { full_name: string } }).manager?.full_name ?? '—'}
                </TableCell>
                <TableCell className="hidden text-sm text-muted-foreground lg:table-cell">
                  {formatDate(user.created_at, 'd MMM yyyy')}
                </TableCell>
                {!readOnly && (
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Actions for ${user.full_name}`}>
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => setEditUser(user)}>
                          <Pencil className="h-4 w-4" />
                          Edit
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => deactivate.mutate({ id: user.id, is_active: !user.is_active })}
                          className={user.is_active ? 'text-destructive focus:text-destructive' : ''}
                        >
                          {user.is_active ? (
                            <><UserX className="h-4 w-4" />Deactivate</>
                          ) : (
                            <><UserCheck className="h-4 w-4" />Activate</>
                          )}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <UserForm
        key={editUser?.id ?? 'closed'}
        open={!!editUser}
        onClose={() => setEditUser(null)}
        editUser={editUser}
      />
    </>
  )
}
