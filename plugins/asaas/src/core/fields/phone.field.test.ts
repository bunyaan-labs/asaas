import { describe, expect, it } from 'vitest'
import {
  formatPhoneNumber,
  getPhoneInfo,
  isPhoneTypeMatching,
  validatePhoneNumber,
} from './phoneValidation'
import {
  phoneField,
  telephoneField,
  TelephoneField,
  PHONE_FIELD_COMPONENT,
} from './phone.field'

describe('phoneValidation', () => {
  describe('validatePhoneNumber - basic & international', () => {
    it('accepts valid E.164 international numbers', () => {
      expect(validatePhoneNumber('+966501234567')).toBe(true)
      expect(validatePhoneNumber('+12025550123')).toBe(true)
      expect(validatePhoneNumber('+447911123456')).toBe(true)
      expect(validatePhoneNumber('+971501234567')).toBe(true)
    })

    it('handles empty / optional fields properly', () => {
      expect(validatePhoneNumber('', { required: false })).toBe(true)
      expect(validatePhoneNumber(null, { required: false })).toBe(true)
      expect(validatePhoneNumber(undefined, { required: false })).toBe(true)
      expect(validatePhoneNumber('   ', { required: false })).toBe(true)
    })

    it('rejects empty values when required is true', () => {
      expect(typeof validatePhoneNumber('', { required: true })).toBe('string')
      expect(typeof validatePhoneNumber(null, { required: true })).toBe('string')
      expect(typeof validatePhoneNumber(undefined, { required: true })).toBe('string')
      expect(typeof validatePhoneNumber('   ', { required: true })).toBe('string')
    })

    it('rejects invalid numbers and garbage strings', () => {
      expect(typeof validatePhoneNumber('not-a-number')).toBe('string')
      expect(typeof validatePhoneNumber('123')).toBe('string')
      expect(typeof validatePhoneNumber('+999999999999999')).toBe('string')
    })
  })

  describe('validatePhoneNumber - local / national numbers with defaultCountry', () => {
    it('accepts local national numbers when defaultCountry is provided', () => {
      expect(validatePhoneNumber('0501234567', { defaultCountry: 'SA' })).toBe(true)
      expect(validatePhoneNumber('07911123456', { defaultCountry: 'GB' })).toBe(true)
    })

    it('rejects local national numbers when defaultCountry is omitted', () => {
      expect(typeof validatePhoneNumber('0501234567')).toBe('string')
    })
  })

  describe('validatePhoneNumber - country restrictions & whitelists', () => {
    it('enforces single country restriction with country option', () => {
      expect(validatePhoneNumber('+966501234567', { country: 'SA' })).toBe(true)
      const error = validatePhoneNumber('+12025550123', { country: 'SA' })
      expect(typeof error).toBe('string')
    })

    it('enforces allowedCountries whitelist', () => {
      const allowed = ['SA', 'AE'] as const
      expect(validatePhoneNumber('+966501234567', { allowedCountries: allowed as any })).toBe(true)
      expect(validatePhoneNumber('+971501234567', { allowedCountries: allowed as any })).toBe(true)

      const error = validatePhoneNumber('+447911123456', { allowedCountries: allowed as any })
      expect(typeof error).toBe('string')
    })
  })

  describe('validatePhoneNumber - phone types (mobile vs landline)', () => {
    it('allows both mobile and fixed_line when allowedTypes is any', () => {
      // Saudi mobile
      expect(validatePhoneNumber('+966501234567', { allowedTypes: 'any' })).toBe(true)
      // Saudi Riyadh landline
      expect(validatePhoneNumber('+966114652000', { allowedTypes: 'any' })).toBe(true)
      // UK London landline
      expect(validatePhoneNumber('+442079460000', { allowedTypes: 'any' })).toBe(true)
    })

    it('enforces allowedTypes: mobile strictly', () => {
      // Saudi mobile
      expect(validatePhoneNumber('+966501234567', { allowedTypes: 'mobile' })).toBe(true)
      // UK Mobile
      expect(validatePhoneNumber('+447911123456', { allowedTypes: 'mobile' })).toBe(true)

      // Saudi landline rejected
      const errorSa = validatePhoneNumber('+966114652000', { allowedTypes: 'mobile' })
      expect(typeof errorSa).toBe('string')
      expect(errorSa).toContain('mobile')

      // UK London landline rejected
      const errorUk = validatePhoneNumber('+442079460000', { allowedTypes: 'mobile' })
      expect(typeof errorUk).toBe('string')
      expect(errorUk).toContain('mobile')
    })

    it('enforces allowedTypes: fixed_line strictly', () => {
      // Saudi landline accepted
      expect(validatePhoneNumber('+966114652000', { allowedTypes: 'fixed_line' })).toBe(true)
      // UK London landline accepted
      expect(validatePhoneNumber('+442079460000', { allowedTypes: 'fixed_line' })).toBe(true)

      // Saudi mobile rejected
      const errorSa = validatePhoneNumber('+966501234567', { allowedTypes: 'fixed_line' })
      expect(typeof errorSa).toBe('string')
      expect(errorSa).toContain('landline')
    })
  })

  describe('formatPhoneNumber', () => {
    it('formats national numbers into E.164 by default', () => {
      expect(formatPhoneNumber('0501234567', 'E164', 'SA')).toBe('+966501234567')
      expect(formatPhoneNumber('+966 50 123 4567', 'E164')).toBe('+966501234567')
    })

    it('formats into INTERNATIONAL standard', () => {
      expect(formatPhoneNumber('+966501234567', 'INTERNATIONAL')).toBe('+966 50 123 4567')
    })

    it('formats into NATIONAL standard', () => {
      expect(formatPhoneNumber('+966501234567', 'NATIONAL')).toBe('050 123 4567')
    })

    it('formats into RFC3966 standard', () => {
      expect(formatPhoneNumber('+966501234567', 'RFC3966')).toBe('tel:+966501234567')
    })
  })

  describe('getPhoneInfo', () => {
    it('returns rich metadata for valid numbers', () => {
      const saInfo = getPhoneInfo('+966501234567')
      expect(saInfo.isValid).toBe(true)
      expect(saInfo.country).toBe('SA')
      expect(saInfo.countryCallingCode).toBe('966')
      expect(saInfo.isMobile).toBe(true)
      expect(saInfo.isFixedLine).toBe(false)
      expect(saInfo.e164).toBe('+966501234567')

      const landlineInfo = getPhoneInfo('+966114652000')
      expect(landlineInfo.isValid).toBe(true)
      expect(landlineInfo.country).toBe('SA')
      expect(landlineInfo.isMobile).toBe(false)
      expect(landlineInfo.isFixedLine).toBe(true)
    })

    it('handles unparseable input gracefully', () => {
      const badInfo = getPhoneInfo('invalid')
      expect(badInfo.isValid).toBe(false)
      expect(badInfo.isPossible).toBe(false)
    })
  })
})

describe('phoneField Payload Schema Generator', () => {
  it('generates a valid TextField with defaults', () => {
    const field = phoneField()
    expect(field.name).toBe('phone')
    expect(field.type).toBe('text')
    expect(field.required).toBe(false)
    expect(field.admin?.components?.Field).toEqual({
      path: PHONE_FIELD_COMPONENT,
      clientProps: { config: {} },
    })
    expect(typeof field.validate).toBe('function')
    expect(Array.isArray(field.hooks?.beforeChange)).toBe(true)
  })

  it('normalizes valid phone numbers to E.164 before saving', () => {
    const field = phoneField({
      config: {
        defaultCountry: 'SA',
        formatOnSave: 'E164',
      },
    })

    const hook = field.hooks?.beforeChange?.[0] as any
    expect(hook).toBeDefined()

    const result = hook({ value: '0501234567' })
    expect(result).toBe('+966501234567')
  })

  it('preserves raw value when formatOnSave is false', () => {
    const field = phoneField({
      config: {
        formatOnSave: false,
      },
    })

    const hook = field.hooks?.beforeChange?.[0] as any
    const result = hook({ value: '  +966 50 123 4567  ' })
    expect(result).toBe('  +966 50 123 4567  ')
  })

  it('provides drop-in compatibility via telephoneField and TelephoneField', () => {
    const customAccess = { read: () => true }
    const fields1 = telephoneField({
      name: 'contactPhone',
      label: 'Contact Phone',
      access: customAccess,
    })
    expect(Array.isArray(fields1)).toBe(true)
    expect(fields1).toHaveLength(1)
    expect((fields1[0] as any).name).toBe('contactPhone')
    expect((fields1[0] as any).access).toEqual(customAccess)

    const fields2 = TelephoneField({
      name: 'whatsapp',
      label: 'WhatsApp',
    })
    expect(Array.isArray(fields2)).toBe(true)
    expect(fields2).toHaveLength(1)
    expect((fields2[0] as any).name).toBe('whatsapp')
  })

  it('configures telephoneField in profileFields correctly', async () => {
    const { profileFields } = await import('../../accounts/collections/profiles')
    const phone = profileFields.find((f: any) => f.name === 'phone') as any
    expect(phone).toBeDefined()
    expect(phone.type).toBe('text')
    expect(phone.admin?.components?.Field?.path).toBe(PHONE_FIELD_COMPONENT)
    expect(typeof phone.validate).toBe('function')
    expect(typeof phone.access?.read).toBe('function')
  }, 15000)
})
