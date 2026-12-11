import { RichText as RichTextConverters } from '@payloadcms/richtext-lexical/react'
import { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical'
import { jsxConverter } from '@/content/blocks/richtext/converters'
import { cn } from '@/core'

type Props = {
  data: SerializedEditorState
} & React.HTMLAttributes<HTMLDivElement>

export function RichTextRenderer(props: Props) {
  const { className, data, ...rest } = props

  if (!data || typeof data !== 'object' || !('root' in data)) {
    return null
  }

  return (
    <div className={cn('prose dark:prose-invert max-w-none', className)}>
      <RichTextConverters data={data} {...rest} converters={jsxConverter} />
    </div>
  )
}

export default RichTextRenderer
