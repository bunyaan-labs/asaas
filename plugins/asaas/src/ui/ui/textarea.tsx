import * as React from 'react'

import { cn } from '@/core'

const Textarea = React.forwardRef<HTMLTextAreaElement, React.ComponentProps<'textarea'>>(
  ({ className, ...props }, ref) => {
    return (
      <textarea
        ref={ref}
        dir="auto"
        data-slot="textarea"
        className={cn(
          'flex field-sizing-content min-h-16 w-full rounded-lg border border-border bg-background px-2.5 py-2 text-start text-base text-foreground transition-all outline-none md:text-sm',
          'placeholder:text-muted-foreground',
          'focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20',
          'disabled:cursor-not-allowed disabled:opacity-50 disabled:bg-muted/50',
          'aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/20',
          className,
        )}
        {...props}
      />
    )
  },
)

Textarea.displayName = 'Textarea'

export { Textarea }
