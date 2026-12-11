'use client'

import React from 'react'
import { EditableText, EditableImage, useFrontendEdit } from '@bunyaan/payload-frontend-editor/client'
import { MediaRenderer } from '@/ui'
import { OrderHistoryClient } from './OrderHistory.client'

export interface OrderHistoryBlockProps {
  bannerImage?: any
  title?: string
  subtitle?: string
  itemsPerPage?: number
  showSearchAndFilters?: boolean
  allowClaimGuestOrders?: boolean
  alternateBgColor?: boolean
  pageId?: string | number
  blockId?: string
  locale?: string
  id?: string
}

export const OrderHistoryBlock: React.FC<OrderHistoryBlockProps> = (props) => {
  const {
    bannerImage,
    title,
    subtitle,
    itemsPerPage = 5,
    showSearchAndFilters = true,
    allowClaimGuestOrders = true,
    alternateBgColor = false,
    pageId,
    blockId: rawBlockId,
    locale,
    id,
  } = props

  const blockId = rawBlockId || id
  const { canEdit, isEditModeActive } = useFrontendEdit()
  const editModeActive = canEdit && isEditModeActive

  const renderedBanner =
    pageId && blockId ? (
      <EditableImage
        value={bannerImage}
        pageId={pageId}
        blockId={blockId}
        field="bannerImage"
        locale={locale}
        alt={title || 'Order History Banner'}
        className="w-full h-40 sm:h-52 object-cover rounded-3xl mb-8 border border-border"
      />
    ) : bannerImage ? (
      <div className="w-full h-40 sm:h-52 overflow-hidden rounded-3xl mb-8 border border-border">
        <MediaRenderer src={bannerImage} className="size-full object-cover" />
      </div>
    ) : null

  const renderedTitle =
    pageId && blockId ? (
      <EditableText
        value={title ?? ''}
        pageId={pageId}
        blockId={blockId}
        field="title"
        locale={locale}
        placeholder="My Order History"
        as="h2"
        className="text-2xl sm:text-3xl font-heading font-bold tracking-tight text-foreground"
      />
    ) : title ? (
      <h2 className="text-2xl sm:text-3xl font-heading font-bold tracking-tight text-foreground">
        {title}
      </h2>
    ) : null

  const renderedSubtitle =
    pageId && blockId ? (
      <EditableText
        value={subtitle ?? ''}
        pageId={pageId}
        blockId={blockId}
        field="subtitle"
        locale={locale}
        multiline
        placeholder="View and manage your previous product purchases, shipments, and orders."
        as="p"
        className="mt-2 text-sm sm:text-base text-muted-foreground whitespace-pre-wrap"
      />
    ) : subtitle ? (
      <p className="mt-2 text-sm sm:text-base text-muted-foreground whitespace-pre-wrap">
        {subtitle}
      </p>
    ) : null

  return (
    <OrderHistoryClient
      bannerNode={bannerImage || editModeActive ? renderedBanner : undefined}
      titleNode={title || editModeActive ? renderedTitle : undefined}
      subtitleNode={subtitle || editModeActive ? renderedSubtitle : undefined}
      itemsPerPage={itemsPerPage}
      showSearchAndFilters={showSearchAndFilters}
      allowClaimGuestOrders={allowClaimGuestOrders}
      alternateBgColor={alternateBgColor}
    />
  )
}

export default OrderHistoryBlock
