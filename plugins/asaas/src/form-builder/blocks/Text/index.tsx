import type { TextField } from '@payloadcms/plugin-form-builder/types'
import type { FieldErrorsImpl, FieldValues, UseFormRegister } from 'react-hook-form'

import { AsaasInput } from '@/ui'
import { Label } from '@/ui'
import React from 'react'

import { Error } from '../Error'
import { Width } from '../Width'

export const Text: React.FC<
  TextField & {
    errors: Partial<FieldErrorsImpl>
    register: UseFormRegister<FieldValues>
  }
> = ({ name, defaultValue, errors, label, register, required, width }) => {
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
        <AsaasInput
          defaultValue={defaultValue}
          id={name}
          type="text"
          aria-invalid={!!errors[name]}
          {...register(name, { required })}
        />
        {errors[name] && <Error name={name} />}
      </div>
    </Width>
  )
}
