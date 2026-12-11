import * as React from 'react'

import { cn } from '@/core'

const AsaasInput = React.forwardRef<HTMLInputElement, React.ComponentProps<'input'>>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        ref={ref}
        type={type}
        dir="auto"
        data-slot="input"
        className={cn(
          'h-8 w-full min-w-0 rounded-lg border border-border bg-background px-2.5 py-1 text-start text-base text-foreground transition-all outline-none md:text-sm',
          'placeholder:text-muted-foreground',
          'focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20',
          'disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 disabled:bg-muted/50',
          'aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/20',
          'file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground',
          'ltr:[&::-webkit-date-and-time-value]:text-left rtl:[&::-webkit-date-and-time-value]:text-right',
          'ltr:[&::-webkit-datetime-edit]:text-left rtl:[&::-webkit-datetime-edit]:text-right',
          '[&:-webkit-autofill]:[transition:background-color_5000s_ease-in-out_0s] [&:-webkit-autofill]:[-webkit-text-fill-color:inherit]',
          className,
        )}
        {...props}
      />
    )
  },
)

AsaasInput.displayName = 'AsaasInput'

export { AsaasInput }
