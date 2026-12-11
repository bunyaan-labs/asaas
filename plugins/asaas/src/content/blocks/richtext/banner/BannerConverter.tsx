import { cn } from '@/core'
import RichTextRenderer from '../RichTextRenderer'

export const BannerConverter = ({ node }: { node: any }) => {
  const { content, style } = node.fields
  return (
    <div className={cn('not-prose mx-auto my-8 w-full')}>
      <div
        className={cn('border py-3 px-6 flex items-center rounded', {
          'border-border bg-card': style === 'info',
          'border-error bg-error/30': style === 'error',
          'border-success bg-success/30': style === 'success',
          'border-warning bg-warning/30': style === 'warning',
        })}
      >
        <RichTextRenderer data={content} className="my-0" />
      </div>
    </div>
  )
}
