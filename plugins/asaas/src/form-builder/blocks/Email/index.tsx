import type { EmailField } from '@payloadcms/plugin-form-builder/types'
import type { FieldErrorsImpl, FieldValues, UseFormRegister } from 'react-hook-form'

import { AsaasInput } from '@/ui'
import { Label } from '@/ui'
import React from 'react'

import { Error } from '../Error'
import { Width } from '../Width'

export const Email: React.FC<
  EmailField & {
    errors: Partial<FieldErrorsImpl>
    register: UseFormRegister<FieldValues>
  }
> = ({
  name = 'email',
  defaultValue,
  errors,
  label = 'Email Address',
  register,
  required,
  width,
}) => {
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
          type="email"
          placeholder="you@example.com"
          aria-invalid={!!errors[name]}
          {...register(name, {
            pattern: /^\S[^\s@]*@\S+$/,
            required: required ? 'Please enter a valid email address' : false,
          })}
        />

        {errors[name] && <Error name={name} />}
      </div>
    </Width>
  )
}
