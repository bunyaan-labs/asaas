import React from 'react'
import { Width } from '../Width'
import type { DefaultTypedEditorState } from '@payloadcms/richtext-lexical'
import RichTextRenderer from '@/content/blocks/richtext/RichTextRenderer'

export const Message: React.FC<{ message: DefaultTypedEditorState }> = ({ message }) => {
  return (
    <Width className="my-12" width="100">
      {message && <RichTextRenderer data={message} />}
    </Width>
  )
}
