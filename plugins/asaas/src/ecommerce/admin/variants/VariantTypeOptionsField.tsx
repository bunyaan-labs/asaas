'use client'

import React from 'react'
import {
  FieldDescription,
  FieldLabel,
  JoinField,
  useDocumentInfo,
  useTranslation,
  withCondition,
} from '@payloadcms/ui'
import { Info } from 'lucide-react'
import type { ClientComponentProps, JoinFieldClient } from 'payload'

type VariantTypeOptionsFieldProps = {
  readonly path: string
  readonly field: Omit<JoinFieldClient, 'type'> & Partial<Pick<JoinFieldClient, 'type'>>
} & Omit<ClientComponentProps, 'customComponents' | 'field'>

/**
 * Custom Join field wrapper for `variantTypes.options` (`Attribute Options`).
 *
 * Payload's native `JoinField` hides the `+ Create New` button on unsaved create
 * views (`!docID`) because child `variantOptions` require a saved `variantType`
 * relation ID. This wrapper displays an explicit save-first prompt on `/create`
 * and delegates directly to Payload's `JoinField` once the document has an `id`.
 */
const VariantTypeOptionsFieldComponent: React.FC<VariantTypeOptionsFieldProps> = (props) => {
  const { field, path } = props
  const docInfo = typeof useDocumentInfo === 'function' ? useDocumentInfo() : undefined
  const translation = typeof useTranslation === 'function' ? useTranslation() : undefined
  const isRtl = Boolean(translation?.i18n?.language?.startsWith('ar'))
  const docID = docInfo?.id

  if (!docID) {
    const {
      admin: { className, description, style, width } = {},
      label,
      required,
    } = (field || {}) as any

    return (
      <div
        className={['field-type', 'join', className].filter(Boolean).join(' ')}
        style={{
          ...style,
          ...(width ? { width } : {}),
        }}
      >
        <FieldLabel label={label} path={path} required={required} />
        <div
          role="status"
          dir={isRtl ? 'rtl' : 'ltr'}
          data-testid="variant-type-save-first-notice"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '14px 16px',
            borderRadius: '8px',
            border: '1px dashed var(--theme-elevation-250, #cbd5e1)',
            backgroundColor: 'var(--theme-elevation-50, #f8fafc)',
            fontSize: '13px',
            color: 'var(--theme-elevation-650, #475569)',
            direction: isRtl ? 'rtl' : 'ltr',
            textAlign: isRtl ? 'right' : 'left',
          }}
        >
          <Info size={15} style={{ flexShrink: 0 }} />
          <span>
            {isRtl
              ? 'احفظ نوع المتغير أولاً لتتمكن من إنشاء وترتيب خيارات المتغير الخاصة به.'
              : 'Save this Variation Type first before creating and ordering its Variation Options.'}
          </span>
        </div>
        {description ? <FieldDescription description={description} path={path} /> : null}
      </div>
    )
  }

  return <JoinField {...(props as any)} />
}

export const VariantTypeOptionsField = withCondition(VariantTypeOptionsFieldComponent)
export default VariantTypeOptionsField
