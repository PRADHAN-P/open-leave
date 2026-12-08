import type { Metadata } from 'next'
import { Poppins } from 'next/font/google'
import type { ReactNode } from 'react'
import './globals.css'
import { Providers } from '@/components/providers'
import { APP_NAME } from '@/components/layout/Logo'

const sans = Poppins({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
})

export const metadata: Metadata = {
  title: APP_NAME,
  description: 'Coordinate leave requests, approvals, balances, and team availability in one place.',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={sans.variable} suppressHydrationWarning>
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
