'use client'

import React from 'react'
import { RichTextEditorBlock as RichTextBlockType } from '@/payload-types'
import RichTextRenderer from '@/content/blocks/richtext/RichTextRenderer'
import { AsaasTitle } from '@/ui'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { EditableText, useFrontendEdit } from '@bunyaan/payload-frontend-editor/client'

export const RichTextEditorBlock: React.FC<RichTextBlockType> = (props) => {
  const { title, subtitle, content } = props
  const { dir, locale } = useLocale()
  const { canEdit, editModeActive } = useFrontendEdit()
  const pageId = (props as any).pageId ?? ''
  const blockId = (props as any).id ?? ''

  return (
    <div className="my-8 flex w-full flex-col items-start gap-4 px-4 md:px-16 lg:px-32 xl:px-64" dir={dir}>
      {(canEdit && editModeActive) || title ? (
        <AsaasTitle
          as="h3"
          titleSize="extraLarge"
          weight="900"
          lineHeight="large"
          color="text-primary"
          dir={dir}
        >
          <EditableText
            value={title}
            pageId={pageId}
            blockId={blockId}
            field="title"
            locale={locale}
          />
        </AsaasTitle>
      ) : null}
      {(canEdit && editModeActive) || subtitle ? (
        <AsaasTitle
          as="h3"
          titleSize="extraLarge"
          weight="900"
          lineHeight="large"
          color="text-primary"
          dir={dir}
        >
          <EditableText
            value={subtitle}
            pageId={pageId}
            blockId={blockId}
            field="subtitle"
            locale={locale}
          />
        </AsaasTitle>
      ) : null}
      {content && <RichTextRenderer data={content} />}
    </div>
  )
}
