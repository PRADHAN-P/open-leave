import type { ReactNode } from 'react'
import { APP_NAME, Logo } from '@/components/layout/Logo'
import { CalendarCheck2, Palmtree, Users } from 'lucide-react'

const points = [
  { icon: CalendarCheck2, text: 'See exactly how many days you have left before you book.' },
  { icon: Users, text: 'Know who is out, so nobody is caught off guard.' },
  { icon: Palmtree, text: 'Requests reach the right approver straight away.' },
]

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-background lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <aside className="relative hidden overflow-hidden bg-brand-gradient text-navy-foreground lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div
          className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-white/[0.04]"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-32 -left-16 h-[28rem] w-[28rem] rounded-full bg-white/[0.04]"
          aria-hidden="true"
        />

        <div className="relative flex items-center gap-3">
          <div className="rounded-xl bg-white px-4 py-2 shadow-sm">
            <Logo height={53} />
          </div>
        </div>

        <div className="relative max-w-md space-y-8">
          <h1 className="text-4xl font-normal leading-tight tracking-tight text-balance">
            Time off, without the back-and-forth.
          </h1>
          <ul className="space-y-4">
            {points.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-3 text-[15px] leading-6 text-white/85">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/10">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-sm text-white/70">© {new Date().getFullYear()} {APP_NAME}</p>
      </aside>

      <main className="flex min-h-screen items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-sm">
          <div className="mb-10 lg:hidden">
            <Logo height={42} />
          </div>
          {children}
        </div>
      </main>
    </div>
  )
}
