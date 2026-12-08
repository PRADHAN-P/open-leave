import { cn } from '@/lib/utils'

export const APP_NAME = process.env.NEXT_PUBLIC_APP_NAME || 'OpenLeave'
const LOGO_URL = process.env.NEXT_PUBLIC_LOGO_URL

// Plain <img> so the logo can be any path or absolute URL (e.g. a public Supabase Storage file).
export function Logo({ height = 40, className }: { height?: number; className?: string }) {
  if (LOGO_URL) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={LOGO_URL} alt={APP_NAME} style={{ height }} className={cn('w-auto', className)} />
  }
  return (
    <span className={cn('font-semibold tracking-tight text-foreground', className)} style={{ fontSize: height * 0.5 }}>
      {APP_NAME}
    </span>
  )
}
