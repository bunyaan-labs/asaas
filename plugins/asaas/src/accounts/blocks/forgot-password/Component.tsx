'use client'

import React from 'react'
import EmailToRetrievePasswordForm from '@/form-builder/components/EmailToRetrievePasswordForm'
import { EditableText, useFrontendEdit } from '@bunyaan/payload-frontend-editor/client'

export interface ForgotPasswordBlockProps {
  title?: string
  pageId?: string | number
  blockId?: string
  locale?: string
  id?: string
}

export const ForgotPasswordBlock: React.FC<ForgotPasswordBlockProps> = (props) => {
  const { title, pageId, blockId: rawBlockId, locale, id } = props
  const blockId = rawBlockId || id
  const { canEdit, isEditModeActive } = useFrontendEdit()
  const editModeActive = canEdit && isEditModeActive

  const renderedTitle = pageId && blockId ? (
    <EditableText
      value={title ?? ''}
      pageId={pageId}
      blockId={blockId}
      field="title"
      locale={locale}
      placeholder="Forgot Password"
      as="span"
    />
  ) : (
    title
  )

  return (
    <EmailToRetrievePasswordForm
      title={title ? renderedTitle : editModeActive ? renderedTitle : undefined}
    />
  )
}

export default ForgotPasswordBlock
