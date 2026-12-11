import type { SelectField } from '@payloadcms/plugin-form-builder/types'
import type { Control, FieldErrorsImpl } from 'react-hook-form'

import { Label } from '@/ui'
import React from 'react'
import { Controller } from 'react-hook-form'

import { Error } from '../Error'
import { Width } from '../Width'

/**
 * Radio — renders a select field as a horizontal radio group.
 * Drop-in replacement for Select when the field has few discrete options
 * (e.g. Gender). Register as blockType "radio" in the form builder.
 */
export const Radio: React.FC<
  SelectField & {
    control: Control
    errors: Partial<FieldErrorsImpl>
  }
> = ({ name, control, errors, label, options, required, width, defaultValue }) => {
  return (
    <Width width={width}>
      <fieldset className="flex flex-col gap-3">
        <legend className="text-[0.95rem] font-medium leading-none text-foreground mb-1">
          {label}
          {required && (
            <span className="text-destructive ml-1">
              * <span className="sr-only">(required)</span>
            </span>
          )}
        </legend>

        <Controller
          control={control}
          defaultValue={defaultValue ?? ''}
          name={name}
          render={({ field: { onChange, value } }) => (
            <div className="flex flex-wrap gap-4">
              {options.map((option) => {
                const id = `${name}-${option.value}`
                const isSelected = value === option.value
                return (
                  <label
                    key={option.value}
                    htmlFor={id}
                    className={[
                      'flex items-center gap-2.5 cursor-pointer rounded-lg border px-4 py-2.5 text-sm font-medium transition-all',
                      isSelected
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border bg-background text-foreground hover:border-primary/50',
                    ].join(' ')}
                  >
                    {/* Hidden native radio for a11y + form submission */}
                    <input
                      type="radio"
                      id={id}
                      name={name}
                      value={option.value}
                      checked={isSelected}
                      onChange={() => onChange(option.value)}
                      className="sr-only"
                    />
                    {/* Visual indicator */}
                    <span
                      className={[
                        'size-4 rounded-full border-2 flex items-center justify-center shrink-0',
                        isSelected ? 'border-primary' : 'border-foreground',
                      ].join(' ')}
                    >
                      {isSelected && <span className="size-2 rounded-full bg-primary" />}
                    </span>
                    {option.label}
                  </label>
                )
              })}
            </div>
          )}
          rules={{ required: required ? 'This field is required' : false }}
        />

        {errors[name] && <Error name={name} />}
      </fieldset>
    </Width>
  )
}
