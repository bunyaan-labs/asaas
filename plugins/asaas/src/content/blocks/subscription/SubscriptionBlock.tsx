'use client'

import React from 'react'
import { SubscriptionBlock as MarketingSubscriptionBlock } from '@bunyaan/payload-marketing/client'
import { EditableText, useFrontendEdit } from '@bunyaan/payload-frontend-editor/client'
import { useLocale } from '@/essentials/providers/Locale.provider'

export interface SubscriptionBlockWrapperProps {
  id?: string
  blockType?: string
  title?: string | null
  description?: string | null
  alternateBgColor?: boolean | null
  enableNameField?: boolean | null
  enableCategorySelection?: boolean | null
  categories?: Array<string | { id: string; title?: string; slug?: string }> | null
  namePlaceholder?: string | null
  emailPlaceholder?: string | null
  buttonText?: string | null
  successMessage?: string | null
  pageId?: string | number
  blockId?: string
  locale?: string
}

export const SubscriptionBlock: React.FC<SubscriptionBlockWrapperProps> = (props) => {
  const { title, description, pageId, blockId: rawBlockId, id, locale: propLocale, ...rest } = props
  const blockId = rawBlockId || id
  const { locale: ctxLocale } = useLocale()
  const locale = propLocale || ctxLocale
  const { canEdit, isEditModeActive } = useFrontendEdit()
  const editModeActive = canEdit && isEditModeActive

  const renderedTitle = pageId && blockId ? (
    <EditableText
      value={title ?? ''}
      pageId={pageId}
      blockId={blockId}
      field="title"
      locale={locale}
      placeholder="Stay Updated! 🚀"
      as="span"
    />
  ) : (
    title
  )

  const renderedDescription = pageId && blockId ? (
    <EditableText
      value={description ?? ''}
      pageId={pageId}
      blockId={blockId}
      field="description"
      locale={locale}
      placeholder="Be the first to know about our latest news and updates."
      as="span"
      multiline
    />
  ) : (
    description
  )

  return (
    <MarketingSubscriptionBlock
      {...(rest as any)}
      title={title ? renderedTitle : editModeActive ? renderedTitle : undefined}
      description={description ? renderedDescription : editModeActive ? renderedDescription : undefined}
    />
  )
}

export default SubscriptionBlock
