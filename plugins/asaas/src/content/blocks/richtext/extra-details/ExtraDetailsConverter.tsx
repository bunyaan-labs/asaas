/**
 * ExtraDetails Component
 *
 * An inline component for rendering an entity name as a clickable trigger
 * that opens a popover with a short excerpt, an image, and a "read more" link.
 *
 * Uses Shadcn UI Popover + Tailwind CSS. No Chakra UI dependency.
 *
 * @component
 * @example
 * ```tsx
 * <ExtraDetailsConverter node={{ fields: { name: 'أحمد محمد', excert: '...', url: '/bio', image: { url: '...' } } }} />
 * ```
 *
 * @param {{ node: any }} props
 * @param {string}  props.node.fields.name      - Display name shown as the inline trigger.
 * @param {string}  props.node.fields.excert    - Short excerpt shown inside the popover.
 * @param {string}  props.node.fields.url       - "Read more" link URL.
 * @param {{ url: string }} props.node.fields.image - Image shown inside the popover.
 * @param {string}  props.node.fields.textAlign - CSS text-align for the excerpt.
 * @param {'ltr'|'rtl'} props.node.fields.direction - Text direction for the excerpt.
 *
 * @returns {React.ReactElement} The rendered inline extra-details component.
 */

import React from 'react'
import { Popover, PopoverContent, PopoverTrigger } from '@/ui'
import { AsaasButton } from '@/ui'
import { MoreHorizontal } from 'lucide-react'

export const ExtraDetailsConverter = ({ node }: { node: any }) => {
  const name = node.fields.name
  const excert = node.fields.excert
  const url = node.fields.url
  const image = node.fields.image
  const textAlign = node.fields.textAlign || 'left'
  const direction = (node.fields.direction as 'ltr' | 'rtl') || 'ltr'

  return (
    <Popover>
      <PopoverTrigger asChild>
        <span
          className="inline cursor-pointer rounded px-1.5 py-0.5 text-[length:inherit] font-semibold transition-colors"
          style={{
            backgroundColor: 'color-mix(in oklch, var(--primary) 15%, transparent)',
            color: 'var(--primary)',
          }}
        >
          {name}
        </span>
      </PopoverTrigger>

      <PopoverContent className="w-80 p-0 overflow-hidden">
        <div className="flex flex-col-reverse gap-4 p-4 md:flex-row">
          <div className="flex flex-1 flex-col gap-3">
            <p
              dir={direction}
              style={{ textAlign }}
              className="text-base leading-relaxed text-foreground"
            >
              {excert}
            </p>
            <AsaasButton
              href={url}
              variant="primary"
              size="small"
              newTab
              icon={<MoreHorizontal size={20} />}
              label="المزيد"
              dir={direction}
            />
          </div>

          {image?.url && (
            <div className="h-24 w-auto max-w-[200px] flex-shrink-0 overflow-hidden rounded-md">
              <img src={image.url} alt={name} className="h-full w-full object-cover" />
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}
