'use client'

import React, { useCallback, useId } from 'react'
import {
  FieldDescription,
  FieldError,
  FieldLabel,
  RenderCustomComponent,
  toast,
  useField,
  useTranslation,
  withCondition,
} from '@payloadcms/ui'
import type { TextFieldClientComponent } from 'payload'
import { pasteTextFieldLocales } from '../fields/fields.locales'
import {
  PasteTextInput,
  readTextFromClipboard,
  type PasteFeedbackKey,
  type PasteStatus,
  type PasteTextInputMessages,
  type PasteTextInputProps,
  type ReadClipboardTextResult,
} from './PasteTextInput'

export {
  PasteTextInput,
  readTextFromClipboard,
  type PasteFeedbackKey,
  type PasteStatus,
  type PasteTextInputMessages,
  type PasteTextInputProps,
  type ReadClipboardTextResult,
}

type LocalizedStringMap = { en: string; ar: string } | Record<string, string>

export interface PasteTextFieldMessagesConfig {
  pasteFromClipboard?: string | LocalizedStringMap
  pasted?: string | LocalizedStringMap
  clipboardEmpty?: string | LocalizedStringMap
  clipboardUnavailable?: string | LocalizedStringMap
}

export interface PasteTextFieldBaseProps {
  fieldProps: React.ComponentProps<TextFieldClientComponent>
  inputType?: React.HTMLInputTypeAttribute
  defaultPlaceholder?: string | LocalizedStringMap
  transformPastedText?: (raw: string) => string
  messages?: PasteTextFieldMessagesConfig
  fieldClassName?: string
  wrapperClassName?: string
  buttonClassName?: string
}

function resolveLocalizedString(val: unknown, lang: 'en' | 'ar'): string | undefined {
  if (typeof val === 'string') return val
  if (val && typeof val === 'object') {
    const record = val as Record<string, unknown>
    const picked =
      record[lang] ?? record.en ?? Object.values(record).find((entry) => typeof entry === 'string')
    return typeof picked === 'string' ? picked : undefined
  }
  return undefined
}

/**
 * Shared Payload CMS v3 text field wrapper around `<PasteTextInput />`.
 */
export const PasteTextFieldBase: React.FC<PasteTextFieldBaseProps> = ({
  fieldProps,
  inputType = 'text',
  defaultPlaceholder,
  transformPastedText,
  messages,
  fieldClassName = 'asaas-paste-text-field',
  wrapperClassName,
  buttonClassName,
}) => {
  const { field, path: pathFromProps, readOnly, validate } = fieldProps

  const {
    admin: {
      autoComplete,
      className,
      description,
      placeholder,
      readOnly: adminReadOnly,
      rtl,
      style,
      width,
    } = {},
    label,
    localized,
    maxLength,
    minLength,
    required,
  } = (field || {}) as any

  const fallbackId = useId()
  const translation = useTranslation?.()
  const uiLang: 'en' | 'ar' = translation?.i18n?.language?.startsWith('ar') ? 'ar' : 'en'

  const memoizedValidate = useCallback(
    (val: unknown, options: any) => {
      if (typeof validate === 'function') {
        return validate(val as string | null | undefined, {
          ...options,
          maxLength,
          minLength,
          required,
        })
      }
      return true
    },
    [validate, maxLength, minLength, required],
  )

  const {
    customComponents: { AfterInput, BeforeInput, Description, Error: ErrorComponent, Label } = {},
    disabled,
    path,
    setValue,
    showError,
    value = '',
  } = useField<string>({
    potentiallyStalePath: pathFromProps,
    validate: memoizedValidate,
  })

  const resolvedPath = path || pathFromProps || ''
  const isReadOnly = Boolean(readOnly || adminReadOnly || disabled)
  const inputId = resolvedPath ? `field-${resolvedPath.replace(/\./g, '__')}` : fallbackId
  const resolvedPlaceholder = resolveLocalizedString(
    placeholder ?? defaultPlaceholder ?? pasteTextFieldLocales.placeholderText,
    uiLang,
  )

  const resolvedMessages: PasteTextInputMessages = {
    pasteFromClipboard: resolveLocalizedString(
      messages?.pasteFromClipboard ?? pasteTextFieldLocales.pasteFromClipboard,
      uiLang,
    ),
    pasted: resolveLocalizedString(messages?.pasted ?? pasteTextFieldLocales.pasted, uiLang),
    clipboardEmpty: resolveLocalizedString(
      messages?.clipboardEmpty ?? pasteTextFieldLocales.clipboardEmpty,
      uiLang,
    ),
    clipboardUnavailable: resolveLocalizedString(
      messages?.clipboardUnavailable ?? pasteTextFieldLocales.clipboardUnavailable,
      uiLang,
    ),
  }

  const handleClipboardFeedback = useCallback((key: PasteFeedbackKey, message: string) => {
    if (key === 'clipboardEmpty' && typeof toast?.info === 'function') {
      toast.info(message)
    } else if (key === 'clipboardUnavailable' && typeof toast?.warning === 'function') {
      toast.warning(message)
    }
  }, [])

  const mergedStyle: React.CSSProperties | undefined =
    style || width ? { ...(style || {}), ...(width ? { width } : {}) } : undefined

  return (
    <div
      className={[
        'field-type',
        'text',
        fieldClassName,
        className,
        showError && 'error',
        isReadOnly && 'read-only',
      ]
        .filter(Boolean)
        .join(' ')}
      style={mergedStyle}
    >
      <RenderCustomComponent
        CustomComponent={Label}
        Fallback={
          <FieldLabel label={label} localized={localized} path={resolvedPath} required={required} />
        }
      />

      <div className="field-type__wrap">
        <RenderCustomComponent
          CustomComponent={ErrorComponent}
          Fallback={<FieldError path={resolvedPath} showError={showError} />}
        />

        {BeforeInput}

        <PasteTextInput
          id={inputId}
          name={resolvedPath}
          type={inputType}
          value={typeof value === 'string' ? value : ''}
          onChange={(nextValue) => setValue(nextValue)}
          placeholder={resolvedPlaceholder}
          autoComplete={autoComplete || 'off'}
          disabled={disabled}
          readOnly={isReadOnly}
          rtl={rtl}
          transformPastedText={transformPastedText}
          messages={resolvedMessages}
          wrapperClassName={wrapperClassName}
          buttonClassName={buttonClassName}
          onClipboardFeedback={handleClipboardFeedback}
        />

        {AfterInput}

        <RenderCustomComponent
          CustomComponent={Description}
          Fallback={<FieldDescription description={description} path={resolvedPath} />}
        />
      </div>
    </div>
  )
}

const PasteTextFieldComponent: TextFieldClientComponent = (props) => {
  return <PasteTextFieldBase fieldProps={props} />
}

/**
 * Reusable Payload CMS v3 text field component with an inline clipboard paste button.
 */
export const PasteTextField = withCondition(PasteTextFieldComponent)
export default PasteTextField
