import { NextRequest, NextResponse } from 'next/server'
import { createClient as createServerClient } from '@/lib/supabase/server'
import { createClient } from '@supabase/supabase-js'

interface NagerHoliday {
  date: string
  name: string
  localName: string
  countryCode: string
  fixed: boolean
  global: boolean
  types: string[]
}

function createAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )
}

export async function POST(request: NextRequest) {
  // Verify caller is admin
  const supabase = await createServerClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  if (profile?.role !== 'admin' && profile?.role !== 'viewer') {
    return NextResponse.json({ message: 'Forbidden' }, { status: 403 })
  }

  const { countryCode, year } = await request.json()

  if (!countryCode || !/^[A-Z]{2}$/.test(countryCode)) {
    return NextResponse.json({ message: 'Invalid country code' }, { status: 400 })
  }

  const targetYear = year ?? new Date().getFullYear()

  // Fetch from Nager.Date public API (free, no key required)
  const res = await fetch(
    `https://date.nager.at/api/v3/PublicHolidays/${targetYear}/${countryCode}`,
    { next: { revalidate: 86400 } } // Cache 24h
  )

  if (!res.ok) {
    if (res.status === 404) {
      return NextResponse.json(
        { message: `No holiday data found for country "${countryCode}" in ${targetYear}` },
        { status: 404 }
      )
    }
    return NextResponse.json({ message: 'Failed to fetch holidays from provider' }, { status: 502 })
  }

  const holidays: NagerHoliday[] = await res.json()

  // Only keep national/public holidays (filter out regional ones)
  const national = holidays.filter((h) => h.global)

  if (national.length === 0) {
    return NextResponse.json({ message: 'No national holidays found', inserted: 0 })
  }

  const adminClient = createAdminClient()

  // Delete existing holidays for this year before re-importing
  await adminClient
    .from('public_holidays')
    .delete()
    .gte('date', `${targetYear}-01-01`)
    .lte('date', `${targetYear}-12-31`)

  // Upsert all holidays
  const rows = national.map((h) => ({
    name: h.localName !== h.name ? `${h.localName} (${h.name})` : h.name,
    date: h.date,
    description: `Public holiday in ${countryCode}`,
  }))

  const { error } = await adminClient.from('public_holidays').insert(rows)

  if (error) {
    return NextResponse.json({ message: error.message }, { status: 500 })
  }

  return NextResponse.json({ inserted: rows.length, year: targetYear, countryCode })
}
