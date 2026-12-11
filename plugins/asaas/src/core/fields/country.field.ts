import type { Field, SelectField } from 'payload'
import { deepMerge } from '../utils/deepMerge'
import { countriesData } from '../static/Countries'
import { countryFieldLocales } from './fields.locales'

export interface CountryFieldOptions {
  name?: string
  label?: any
  required?: boolean
  overrides?: Partial<SelectField>
}

export const countryFieldOptions = countriesData.map((c) => ({
  label: c.label.en,
  value: c.value,
}))

export const countryField = (options: CountryFieldOptions = {}): Field => {
  const { name = 'country', label = countryFieldLocales.country, required = false, overrides = {} } = options

  const defaultField: SelectField = {
    name,
    label,
    type: 'select',
    required,
    options: countriesData.map((c) => ({
      label: c.label.en,
      value: c.value,
    })),
  }

  return deepMerge(defaultField, overrides)
}

/** PascalCase alias for countryField */
export const CountryField = countryField

