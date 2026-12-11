import type { TextField } from '@payloadcms/plugin-form-builder/types'
import type { FieldErrorsImpl, FieldValues, UseFormRegister } from 'react-hook-form'
import { Label } from '@/ui'
import { Textarea as TextAreaComponent } from '@/ui'
import React from 'react'
import { Error } from '../Error'
import { Width } from '../Width'

export const Textarea: React.FC<
  TextField & {
    errors: Partial<FieldErrorsImpl>
    register: UseFormRegister<FieldValues>
    rows?: number
  }
> = ({ name, defaultValue, errors, label, register, required, rows = 3, width }) => {
  return (
    <Width width={width}>
      <div className="flex flex-col gap-2">
        <Label
          htmlFor={name}
          className="text-[0.95rem] font-medium leading-none text-foreground mb-1"
        >
          {label}

          {required && (
            <span className="text-destructive ml-1">
              * <span className="sr-only">(required)</span>
            </span>
          )}
        </Label>

        <TextAreaComponent
          defaultValue={defaultValue}
          id={name}
          rows={rows}
          className="min-h-[8rem] resize-y"
          aria-invalid={!!errors[name]}
          {...register(name, { required: required ? 'This field is required' : false })}
        />

        {errors[name] && <Error name={name} />}
      </div>
    </Width>
  )
}
