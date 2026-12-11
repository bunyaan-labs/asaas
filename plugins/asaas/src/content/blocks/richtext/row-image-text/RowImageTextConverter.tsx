import { cn } from '@/core'

import { MultilineText } from '@/ui'
import Image from 'next/image'

export const RowImageTextConverter = ({ node }: { node: any }) => {
  const text = node.fields.text || ''
  const image = node.fields.image || null
  const align = node.fields.align || 'left'
  const textAlign = node.fields.textAlign || 'left'
  const direction = (node.fields.direction as 'ltr' | 'rtl') || 'ltr'

  return (
    <div
      className={cn(
        'not-prose flex flex-col gap-8 md:flex-row',
        align !== 'left' && 'md:flex-row-reverse',
      )}
    >
      {/* Text column — takes up remaining space */}
      <MultilineText
        element="p"
        text={text}
        dir={direction}
        style={{ textAlign }}
        className="flex-[2] text-base leading-relaxed text-foreground"
      />

      {/* Image column — capped at 30% width on md+ */}
      {image?.url && (
        <div className="w-full flex-1 md:max-w-[30%]">
          <Image
            width={image?.width || 640}
            height={image?.height || 480}
            fetchPriority="low"
            loading="lazy"
            decoding="async"
            src={image.url}
            alt={text}
            className="h-auto w-full max-w-full rounded-md object-cover"
          />
        </div>
      )}
    </div>
  )
}
