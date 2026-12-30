import type { ComponentProps } from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '../../lib/utils'
const variants = cva(
  'btn inline-flex shrink-0 items-center justify-center gap-2 font-semibold transition-colors disabled:opacity-50',
  {
    variants: {
      variant: {
        default: 'primary',
        outline: 'outline-btn',
        ghost: 'ghost',
        soft: 'soft',
        danger: 'danger',
      },
    },
    defaultVariants: { variant: 'default' },
  },
)
export function Button({
  asChild = false,
  variant,
  className,
  ...props
}: ComponentProps<'button'> & VariantProps<typeof variants> & { asChild?: boolean }) {
  const Component = asChild ? Slot : 'button'
  return <Component className={cn(variants({ variant }), className)} {...props} />
}
