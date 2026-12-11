import type { StateField } from '@payloadcms/plugin-form-builder/types'
import type { Control, FieldErrorsImpl } from 'react-hook-form'

import { Label } from '@/ui'
import { AsaasInput } from '@/ui'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/ui'
import React, { useEffect } from 'react'
import { Controller, useFormContext, useWatch } from 'react-hook-form'

import { Error } from '../Error'
import { Width } from '../Width'
import { stateOptions } from './options'

export const State: React.FC<
  StateField & {
    control: Control
    errors: Partial<FieldErrorsImpl>
  }
> = ({ name = 'state', control, errors, label = 'State / Province', required, width }) => {
  const { setValue } = useFormContext()

  // Watch the "country" field — reset state whenever country changes away from US
  const selectedCountry = useWatch({ control, name: 'country' })
  const isUS = !selectedCountry || selectedCountry === 'US'

  useEffect(() => {
    if (!isUS) {
      setValue(name, '')
    }
  }, [isUS, name, setValue])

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

        {isUS ? (
          /* US state dropdown */
          <Controller
            control={control}
            defaultValue=""
            name={name}
            render={({ field: { onChange, value } }) => {
              const controlledValue = stateOptions.find((t) => t.value === value)
              return (
                <Select onValueChange={(val) => onChange(val)} value={controlledValue?.value}>
                  <SelectTrigger
                    className="w-full h-8 px-2.5 py-1 text-sm rounded-lg border-border bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 transition-all"
                    id={name}
                  >
                    <SelectValue placeholder={label} />
                  </SelectTrigger>
                  <SelectContent>
                    {stateOptions.map(({ label, value }) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )
            }}
            rules={{ required: required ? 'This field is required' : false }}
          />
        ) : (
          /* Free-text region/province/state for non-US countries */
          <Controller
            control={control}
            defaultValue=""
            name={name}
            render={({ field: { onChange, value } }) => (
              <AsaasInput
                id={name}
                type="text"
                value={value ?? ''}
                onChange={onChange}
                placeholder="State / Province / Region"
                aria-invalid={!!errors[name]}
              />
            )}
            rules={{ required: required ? 'This field is required' : false }}
          />
        )}

        {errors[name] && <Error name={name} />}
      </div>
    </Width>
  )
}
