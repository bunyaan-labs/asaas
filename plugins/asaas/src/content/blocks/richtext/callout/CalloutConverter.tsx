/**
 * Callout Component
 *
 * A simple callout component for highlighting important information or tips.
 * Uses Shadcn UI Alert + Tailwind CSS for styling with a distinctive visual appearance.
 *
 * @component
 * @example
 * ```tsx
 * <CalloutConverter node={{ fields: { text: "This is an important note to remember!" } }} />
 * ```
 *
 * @param {{ node: any }} props - The component props.
 * @param {string} props.node.fields.text - The text content to display in the callout.
 * @param {'info'|'warning'|'success'|'error'} props.node.fields.variant - Visual variant.
 * @param {string} props.node.fields.textAlign - CSS text-align value.
 * @param {'ltr'|'rtl'} props.node.fields.direction - Text direction.
 *
 * @returns {React.ReactElement} The rendered callout component.
 */

import React from 'react'
import { Alert, AlertDescription } from '@/ui'
import { cn } from '@/core'

type CalloutVariant = 'info' | 'warning' | 'success' | 'error'

/**
 * Per-variant CSS custom property references.
 * These map to the semantic variables defined in globals.css
 * and respond automatically to [data-theme='dark'] / [data-theme='light'].
 */
const variantStyles: Record<CalloutVariant, React.CSSProperties> = {
  info: {
    backgroundColor: 'color-mix(in oklch, var(--primary) 12%, transparent)',
    borderColor: 'var(--primary)',
  },
  warning: {
    backgroundColor: 'color-mix(in oklch, var(--warning) 20%, transparent)',
    borderColor: 'var(--warning)',
  },
  success: {
    backgroundColor: 'color-mix(in oklch, var(--success) 20%, transparent)',
    borderColor: 'var(--success)',
  },
  error: {
    backgroundColor: 'color-mix(in oklch, var(--error)   20%, transparent)',
    borderColor: 'var(--error)',
  },
}

export const CalloutConverter = ({ node }: { node: any }) => {
  const text = node.fields.text
  const variant = (node.fields.variant as CalloutVariant) || 'info'
  const textAlign = node.fields.textAlign || 'left'
  const direction = (node.fields.direction as 'ltr' | 'rtl') || 'ltr'

  return (
    <div className={cn('not-prose flex', direction === 'rtl' ? 'justify-end' : 'justify-start')}>
      <Alert
        className={cn(
          'my-4 w-fit rounded-lg border-0 px-5 py-4 shadow-sm',
          direction === 'rtl' ? 'border-r-4' : 'border-l-4',
        )}
        style={variantStyles[variant]}
      >
        <AlertDescription
          dir={direction}
          className="text-base leading-relaxed text-foreground"
          style={{ textAlign }}
        >
          {text}
        </AlertDescription>
      </Alert>
    </div>
  )
}
