'use client'

import React from 'react'
import { CartView } from './CartView'
import { EditableText, useFrontendEdit } from '@bunyaan/payload-frontend-editor/client'

export interface CartBlockProps {
  title?: string
  pageId?: string | number
  blockId?: string
  locale?: string
  id?: string
}

export const CartBlock: React.FC<CartBlockProps> = (props) => {
  const { title, pageId, blockId: rawBlockId, locale, id } = props
  const blockId = rawBlockId || id
  const { canEdit, isEditModeActive } = useFrontendEdit()
  const editModeActive = canEdit && isEditModeActive

  const renderedTitle =
    pageId && blockId ? (
      <EditableText
        value={title ?? ''}
        pageId={pageId}
        blockId={blockId}
        field="title"
        locale={locale}
        placeholder="Shopping Cart"
        as="span"
      />
    ) : (
      title
    )

  return <CartView title={title ? renderedTitle : editModeActive ? renderedTitle : undefined} />
}

export default CartBlock
