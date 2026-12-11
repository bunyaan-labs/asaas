'use client'

import type { FieldErrorsImpl, FieldValues, Control } from 'react-hook-form'

import { Label } from '@/ui'
import { Button } from '@/ui'
import { Calendar } from '@/ui'
import { Popover, PopoverContent, PopoverTrigger } from '@/ui'
import { CalendarIcon } from 'lucide-react'
import React from 'react'
import { Controller } from 'react-hook-form'
import { format, parseISO, isValid } from 'date-fns'
import { cn } from '@/core'

import { Error } from '../Error'
import { Width } from '../Width'

export interface DateFieldProps {
  name: string
  label: string
  defaultValue?: string
  required?: boolean
  width?: number
  errors: Partial<FieldErrorsImpl>
  control: Control<FieldValues>
}

export const Date: React.FC<DateFieldProps> = ({
  name,
  defaultValue,
  errors,
  label,
  control,
  required,
  width,
}) => {
  return (
    <Width width={width}>
      <div className="flex flex-col gap-2">
        <Label className="text-[0.95rem] font-medium leading-none text-foreground mb-1">
          {label}
          {required && (
            <span className="text-destructive ml-1">
              * <span className="sr-only">(required)</span>
            </span>
          )}
        </Label>

        <Controller
          control={control}
          name={name}
          defaultValue={defaultValue ?? ''}
          rules={{ required: required ? 'This field is required' : false }}
          render={({ field: { onChange, value } }) => {
            // Parse stored ISO string → Date object for the Calendar
            const parsed = value ? parseISO(value) : undefined
            const selected = parsed && isValid(parsed) ? parsed : undefined

            return (
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    id={name}
                    variant="outline"
                    className={cn(
                      'h-8 w-full justify-start px-2.5 text-sm rounded-lg border-border bg-background text-foreground font-normal',
                      !selected && 'text-muted-foreground',
                    )}
                  >
                    <CalendarIcon className="mr-2 size-4 shrink-0 opacity-60" />
                    {selected ? format(selected, 'PPP') : <span>Pick a date</span>}
                  </Button>
                </PopoverTrigger>

                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={selected}
                    onSelect={(day) => onChange(day ? format(day, 'yyyy-MM-dd') : '')}
                    captionLayout="dropdown"
                    fromYear={1900}
                    toYear={new globalThis.Date().getFullYear()}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            )
          }}
        />

        {errors[name] && <Error name={name} />}
      </div>
    </Width>
  )
}
