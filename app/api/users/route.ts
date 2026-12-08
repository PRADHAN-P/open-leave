import { NextRequest, NextResponse } from 'next/server'
import { financialYear } from '@/lib/utils'
import { createClient as createServerClient } from '@/lib/supabase/server'
import { createClient } from '@supabase/supabase-js'

function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!url || !key) {
    throw new Error(
      'Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variables.'
    )
  }

  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
}

export async function POST(request: NextRequest) {
  // 1. Verify the caller is an authenticated admin
  const supabase = await createServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
  }

  const { data: callerProfile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  if (callerProfile?.role !== 'admin') {
    return NextResponse.json({ message: 'Forbidden — admin access required' }, { status: 403 })
  }

  // 2. Parse & validate body
  const body = await request.json()
  const { email, password, full_name, role, department_id, manager_id, leave_balances: balanceOverrides } = body

  if (!email || !password || !full_name) {
    return NextResponse.json({ message: 'email, password and full_name are required' }, { status: 400 })
  }

  // 3. Create the Supabase auth user
  let adminClient: ReturnType<typeof createAdminClient>
  try {
    adminClient = createAdminClient()
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Server misconfiguration'
    return NextResponse.json({ message: msg }, { status: 500 })
  }

  const { data: created, error: authError } = await adminClient.auth.admin.createUser({
    email,
    password,
    email_confirm: true,           // mark email as confirmed immediately
    user_metadata: {
      full_name,
      role: role ?? 'user',
    },
  })

  if (authError) {
    // Surface clear messages for common errors
    const msg =
      authError.message.includes('already registered') || authError.message.includes('already been registered')
        ? `A user with email "${email}" already exists.`
        : authError.message
    return NextResponse.json({ message: msg }, { status: 400 })
  }

  if (!created.user) {
    return NextResponse.json({ message: 'User created but no user object returned' }, { status: 500 })
  }

  const newUserId = created.user.id

  // 4. Upsert the profile (the DB trigger creates a basic row; we ensure
  //    role / department / manager are set correctly via upsert).
  const { error: profileError } = await adminClient
    .from('profiles')
    .upsert(
      {
        id: newUserId,
        email,
        full_name,
        role: role ?? 'user',
        department_id: department_id || null,
        manager_id: manager_id || null,
        is_active: true,
      },
      { onConflict: 'id' }          // update if trigger already created the row
    )

  if (profileError) {
    // Auth user was created — clean up to avoid orphaned auth records
    await adminClient.auth.admin.deleteUser(newUserId)
    return NextResponse.json(
      { message: `Profile creation failed: ${profileError.message}` },
      { status: 500 }
    )
  }

  // 5. Set leave balances for the current financial year (1 Jul – 30 Jun).
  //    If the admin provided custom allocations use those; otherwise fall
  //    back to each leave type's default days_allowed.
  const currentYear = financialYear()

  const { data: leaveTypes } = await adminClient
    .from('leave_types')
    .select('id, days_allowed')
    .eq('is_active', true)

  if (leaveTypes?.length) {
    // Build a lookup from any admin-provided overrides
    const overrideMap: Record<string, number> = {}
    if (Array.isArray(balanceOverrides)) {
      for (const o of balanceOverrides) {
        if (o.leave_type_id && typeof o.total_days === 'number') {
          overrideMap[o.leave_type_id] = o.total_days
        }
      }
    }

    await adminClient.from('leave_balances').upsert(
      leaveTypes.map((lt) => ({
        user_id: newUserId,
        leave_type_id: lt.id,
        year: currentYear,
        total_days: overrideMap[lt.id] ?? lt.days_allowed,
        used_days: 0,
      })),
      { onConflict: 'user_id,leave_type_id,year' }   // update if trigger already inserted
    )
  }

  return NextResponse.json({ id: newUserId }, { status: 201 })
}
