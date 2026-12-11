import type { TextField } from '@payloadcms/plugin-form-builder/types'
import type { FieldErrorsImpl, FieldValues, UseFormRegister } from 'react-hook-form'

import { AsaasInput } from '@/ui'
import { Label } from '@/ui'
import React from 'react'

import { Error } from '../Error'
import { Width } from '../Width'

export const Number: React.FC<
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
          type="number"
          inputMode="numeric"
          aria-invalid={!!errors[name]}
          className="[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
          {...register(name, { required: required ? 'This field is required' : false })}
        />
        {errors[name] && <Error name={name} />}
      </div>
    </Width>
  )
}
