import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2',
  {
    variants: {
      variant: {
        default: 'border-transparent bg-primary text-primary-foreground',
        secondary: 'border-transparent bg-secondary text-secondary-foreground',
        destructive: 'border-transparent bg-destructive text-destructive-foreground',
        outline: 'text-foreground',
        pending: 'border-amber-200 bg-amber-50 text-amber-800',
        approved: 'border-emerald-200 bg-emerald-50 text-emerald-800',
        declined: 'border-rose-200 bg-rose-50 text-rose-800',
        cancelled: 'border-stone-200 bg-stone-50 text-stone-600',
        admin: 'border-transparent bg-purple-100 text-purple-700',
        approver: 'border-transparent bg-blue-100 text-blue-700',
        viewer: 'border-transparent bg-teal-100 text-teal-700',
        user: 'border-transparent bg-stone-100 text-stone-700',
      },
    },
    defaultVariants: { variant: 'default' },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />
}

export { Badge, badgeVariants }
