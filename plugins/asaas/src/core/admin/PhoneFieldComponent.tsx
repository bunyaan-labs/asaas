'use client'

import React, { useCallback, useId } from 'react'
import 'react-phone-number-input/style.css'
import PhoneInput from 'react-phone-number-input'
import { FieldDescription, FieldLabel, RenderCustomComponent, useField } from '@payloadcms/ui'
import type { TextFieldClientComponent } from 'payload'
import type { PhoneFieldConfig } from '../fields/phone.field'
import { phoneFieldLocales } from '../fields/fields.locales'

export interface PhoneFieldComponentProps {
  config?: PhoneFieldConfig
}

/**
 * Payload CMS v3 custom client field component for telephone and mobile inputs.
 *
 * Integrates `react-phone-number-input` with full international flag selection,
 * E.164 normalization, dark/light theme styling, and real-time validation.
 */
export const PhoneFieldComponent: TextFieldClientComponent = (props) => {
  const { field, path, readOnly, validate } = props
  const clientConfig: PhoneFieldConfig = (field?.admin as any)?.clientProps?.config || (props as any)?.clientProps?.config || {}

  const {
    admin: { className, description, placeholder, readOnly: adminReadOnly, style, width } = {},
    label,
    required,
  } = field as any

  const isReadOnly = Boolean(readOnly || adminReadOnly)
  const inputId = useId()

  const memoizedValidate = useCallback(
    (val: unknown, options: any) => {
      if (typeof validate === 'function') {
        return validate(val as string | null | undefined, {
          ...options,
          required,
        })
      }
      return true
    },
    [validate, required],
  )

  const {
    customComponents: { AfterInput, BeforeInput, Description, Label } = {},
    errorMessage,
    setValue,
    showError,
    value = '',
  } = useField<string>({
    path,
    validate: memoizedValidate,
  })

  const defaultPlaceholder =
    typeof placeholder === 'string'
      ? placeholder
      : phoneFieldLocales.placeholderPhone?.en || 'Enter phone number...'

  return (
    <div
      className={`asaas-phone-field-wrapper field-type text ${className || ''} ${showError ? 'error' : ''} ${isReadOnly ? 'read-only' : ''}`}
      style={{ width }}
    >
      <RenderCustomComponent
        CustomComponent={Label}
        Fallback={<FieldLabel label={label} path={path} required={required} />}
      />

      {BeforeInput}

      <div
        className={`asaas-phone-input-container ${showError ? 'has-error' : ''} ${isReadOnly ? 'is-disabled' : ''}`}
        style={style}
      >
        <PhoneInput
          id={inputId}
          name={path}
          value={value || ''}
          onChange={(nextVal) => {
            setValue(nextVal || '')
          }}
          disabled={isReadOnly}
          readOnly={isReadOnly}
          placeholder={defaultPlaceholder}
          defaultCountry={clientConfig.defaultCountry}
          country={clientConfig.country}
          countries={clientConfig.allowedCountries}
          international={clientConfig.international !== false}
          withCountryCallingCode={clientConfig.international !== false}
          countrySelectProps={{
            unicodeFlags: Boolean(clientConfig.unicodeFlags),
          }}
          className="asaas-phone-input"
        />
      </div>

      {showError && errorMessage && (
        <div className="field-error-msg" style={{ color: 'var(--theme-error-500, #ef4444)', fontSize: '0.85rem', marginTop: '0.35rem' }}>
          {errorMessage}
        </div>
      )}

      <RenderCustomComponent
        CustomComponent={Description}
        Fallback={
          <FieldDescription
            className={`field-description-${path.replace(/\./g, '__')}`}
            description={description ?? ''}
            path={path}
          />
        }
      />

      {AfterInput}

      <style jsx global>{`
        .asaas-phone-input-container {
          position: relative;
          width: 100%;
        }

        .asaas-phone-input-container .PhoneInput {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          width: 100%;
          border: 1px solid var(--theme-elevation-150, #e5e7eb);
          background-color: var(--theme-input-bg, var(--theme-elevation-50, #ffffff));
          color: var(--theme-text, #111827);
          border-radius: var(--style-radius-m, 4px);
          padding: 0 0.75rem;
          height: 40px;
          transition: border-color 0.15s ease, box-shadow 0.15s ease;
        }

        .asaas-phone-input-container:hover .PhoneInput {
          border-color: var(--theme-elevation-250, #9ca3af);
        }

        .asaas-phone-input-container .PhoneInput:focus-within {
          border-color: var(--theme-elevation-400, #3b82f6);
          box-shadow: 0 0 0 1px var(--theme-elevation-400, #3b82f6);
        }

        .asaas-phone-input-container.has-error .PhoneInput {
          border-color: var(--theme-error-500, #ef4444) !important;
        }

        .asaas-phone-input-container.is-disabled .PhoneInput {
          opacity: 0.6;
          cursor: not-allowed;
          background-color: var(--theme-elevation-100, #f3f4f6);
        }

        .asaas-phone-input-container .PhoneInputCountry {
          display: flex;
          align-items: center;
          gap: 0.25rem;
          margin-right: 0.25rem;
          cursor: pointer;
        }

        .asaas-phone-input-container .PhoneInputCountrySelect {
          background-color: var(--theme-input-bg, var(--theme-elevation-50, #ffffff));
          color: var(--theme-text, #111827);
          border: none;
          cursor: pointer;
          font-family: inherit;
        }

        .asaas-phone-input-container .PhoneInputCountrySelect option {
          background-color: var(--theme-elevation-50, #ffffff);
          color: var(--theme-text, #111827);
        }

        .asaas-phone-input-container .PhoneInputCountryIcon {
          width: 1.5rem;
          height: 1rem;
          box-shadow: 0 0 1px rgba(0, 0, 0, 0.5);
          border-radius: 2px;
          overflow: hidden;
        }

        .asaas-phone-input-container .PhoneInputCountrySelectArrow {
          border-color: var(--theme-text, #4b5563);
          opacity: 0.6;
        }

        .asaas-phone-input-container .PhoneInputInput {
          flex: 1;
          min-width: 0;
          background: transparent;
          border: none;
          color: var(--theme-text, #111827);
          font-family: inherit;
          font-size: 0.95rem;
          height: 100%;
          outline: none;
        }

        .asaas-phone-input-container .PhoneInputInput::placeholder {
          color: var(--theme-elevation-400, #9ca3af);
        }
      `}</style>
    </div>
  )
}
