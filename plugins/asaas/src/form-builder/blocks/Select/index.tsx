import type { SelectField } from '@payloadcms/plugin-form-builder/types'
import type { Control, FieldErrorsImpl } from 'react-hook-form'

import { Label } from '@/ui'
import {
  Select as SelectComponent,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/ui'
import React from 'react'
import { Controller } from 'react-hook-form'

import { Error } from '../Error'
import { Width } from '../Width'

export const Select: React.FC<
  SelectField & {
    control: Control
    errors: Partial<FieldErrorsImpl>
  }
> = ({ name, control, errors, label, options, required, width, defaultValue }) => {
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
        <Controller
          control={control}
          defaultValue={defaultValue}
          name={name}
          render={({ field: { onChange, value } }) => {
            const controlledValue = options.find((t) => t.value === value)

            return (
              <SelectComponent
                onValueChange={(val) => onChange(val)}
                value={controlledValue?.value}
              >
                <SelectTrigger
                  className="w-full h-8 px-2.5 py-1 text-sm rounded-lg border-border bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 transition-all"
                  id={name}
                >
                  <SelectValue placeholder={label} />
                </SelectTrigger>
                <SelectContent>
                  {options.map(({ label, value }) => {
                    return (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    )
                  })}
                </SelectContent>
              </SelectComponent>
            )
          }}
          rules={{ required: required ? 'This field is required' : false }}
        />
        {errors[name] && <Error name={name} />}
      </div>
    </Width>
  )
}
