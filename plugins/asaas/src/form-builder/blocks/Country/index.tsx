import type { CountryField } from '@payloadcms/plugin-form-builder/types'
import type { Control, FieldErrorsImpl } from 'react-hook-form'
import { Label } from '@/ui'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/ui'
import React from 'react'
import { Controller } from 'react-hook-form'
import { Error } from '../Error'
import { Width } from '../Width'
import { getCountriesList } from '@/core'
import { useLocale } from '@/essentials/providers/Locale.provider'

export const Country: React.FC<
  CountryField & {
    control: Control
    errors: Partial<FieldErrorsImpl>
  }
> = ({ name = 'country', control, errors, label = 'Country', required, width }) => {
  //get current locale
  const { locale } = useLocale()
  //get countries list based on current locale
  const countriesList = getCountriesList(locale)
  return (
    <Width width={width}>
      <div className="flex flex-col gap-2">
        <Label
          className="text-[0.95rem] font-medium leading-none text-foreground mb-1"
          htmlFor={name}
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
          defaultValue=""
          name={name}
          render={({ field: { onChange, value } }) => {
            const controlledValue = countriesList.find((t) => t.value === value)

            return (
              <Select onValueChange={(val) => onChange(val)} value={controlledValue?.value}>
                <SelectTrigger
                  className="w-full h-8 px-2.5 py-1 text-sm rounded-lg border-border bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 transition-all"
                  id={name}
                >
                  <SelectValue placeholder={label} />
                </SelectTrigger>
                <SelectContent>
                  {countriesList.map(({ label, value }) => {
                    return (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    )
                  })}
                </SelectContent>
              </Select>
            )
          }}
          rules={{ required: required ? 'This field is required' : false }}
        />
        {errors[name] && <Error name={name} />}
      </div>
    </Width>
  )
}
