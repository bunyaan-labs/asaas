'use client'

import React from 'react'
import { useSearchParams } from 'next/navigation'
import PasswordResetForm from '@/form-builder/components/PasswordResetForm'
import { EditableText, useFrontendEdit } from '@bunyaan/payload-frontend-editor/client'

export interface ResetPasswordBlockProps {
  title?: string
  pageId?: string | number
  blockId?: string
  locale?: string
  id?: string
}

export const ResetPasswordBlock: React.FC<ResetPasswordBlockProps> = (props) => {
  const { title, pageId, blockId: rawBlockId, locale, id } = props
  const searchParams = useSearchParams()
  const token = searchParams.get('token') || ''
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
      placeholder="Reset Your Password"
      as="span"
    />
  ) : (
    title
  )

  return (
    <PasswordResetForm
      token={token}
      title={title ? renderedTitle : editModeActive ? renderedTitle : undefined}
    />
  )
}

export default ResetPasswordBlock
