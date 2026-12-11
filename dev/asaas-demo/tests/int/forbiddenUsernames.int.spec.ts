import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { ValidationError } from 'payload'
import {
  isForbiddenUsername,
  validateUsername,
  validateUsernameField,
  validateUsernameHook,
  resolveForbiddenUsernames,
  getForbiddenUsernames,
  setForbiddenUsernamesOverride,
  resetForbiddenUsernamesOverride,
  type ForbiddenUsernamesOption,
} from '@/accounts/utils/forbiddenUsernames'
import defaultForbiddenUsernames from '../../../../plugins/asaas/src/accounts/forbiddenUsernames.json'

describe('Forbidden Usernames Security & Validation Suite', () => {
  afterEach(() => {
    resetForbiddenUsernamesOverride()
  })

  describe('Default Prohibited Usernames List (forbiddenUsernames.json)', () => {
    it('loads the default list containing RFC/security reserved usernames', () => {
      expect(Array.isArray(defaultForbiddenUsernames)).toBe(true)
      expect(defaultForbiddenUsernames.length).toBeGreaterThan(200)

      // Key security names must be present
      expect(defaultForbiddenUsernames).toContain('root')
      expect(defaultForbiddenUsernames).toContain('admin')
      expect(defaultForbiddenUsernames).toContain('administrator')
      expect(defaultForbiddenUsernames).toContain('system')
      expect(defaultForbiddenUsernames).toContain('api')
      expect(defaultForbiddenUsernames).toContain('superuser')
      expect(defaultForbiddenUsernames).toContain('billing')
      expect(defaultForbiddenUsernames).toContain('security')
    })
  })

  describe('isForbiddenUsername helper', () => {
    it('detects standard forbidden usernames', () => {
      expect(isForbiddenUsername('root')).toBe(true)
      expect(isForbiddenUsername('admin')).toBe(true)
      expect(isForbiddenUsername('administrator')).toBe(true)
      expect(isForbiddenUsername('support')).toBe(true)
      expect(isForbiddenUsername('moderator')).toBe(true)
    })

    it('is case-insensitive', () => {
      expect(isForbiddenUsername('ROOT')).toBe(true)
      expect(isForbiddenUsername('Admin')).toBe(true)
      expect(isForbiddenUsername('ADMINISTRATOR')).toBe(true)
      expect(isForbiddenUsername('SuPpOrT')).toBe(true)
    })

    it('normalizes whitespace and strips leading "@" handles', () => {
      expect(isForbiddenUsername('  root  ')).toBe(true)
      expect(isForbiddenUsername('@admin')).toBe(true)
      expect(isForbiddenUsername('  @administrator  ')).toBe(true)
      expect(isForbiddenUsername('@@@system')).toBe(true)
    })

    it('permits valid, regular usernames', () => {
      expect(isForbiddenUsername('john_doe')).toBe(false)
      expect(isForbiddenUsername('developer42')).toBe(false)
      expect(isForbiddenUsername('alex.smith')).toBe(false)
      expect(isForbiddenUsername('administrative_assistant')).toBe(false)
      expect(isForbiddenUsername('superhero')).toBe(false)
    })

    it('handles non-string or falsy input gracefully', () => {
      expect(isForbiddenUsername(null)).toBe(false)
      expect(isForbiddenUsername(undefined)).toBe(false)
      expect(isForbiddenUsername('')).toBe(false)
      expect(isForbiddenUsername('   ')).toBe(false)
    })
  })

  describe('validateUsername helper', () => {
    it('returns true for valid usernames', () => {
      expect(validateUsername('john_doe')).toBe(true)
      expect(validateUsername('jane-smith')).toBe(true)
      expect(validateUsername('user.name.123')).toBe(true)
    })

    it('enforces minimum length of 3 characters', () => {
      const result = validateUsername('ab')
      expect(result).toBe('Username must be at least 3 characters long.')
    })

    it('enforces maximum length of 50 characters', () => {
      const longName = 'a'.repeat(51)
      const result = validateUsername(longName)
      expect(result).toBe('Username cannot exceed 50 characters.')
    })

    it('rejects disallowed special characters', () => {
      expect(validateUsername('john doe')).toContain('alphanumeric characters')
      expect(validateUsername('user$name')).toContain('alphanumeric characters')
      expect(validateUsername('user#1')).toContain('alphanumeric characters')
      expect(validateUsername('user*test')).toContain('alphanumeric characters')
    })

    it('returns descriptive error message when forbidden username is used', () => {
      const result = validateUsername('admin')
      expect(typeof result).toBe('string')
      expect(result).toContain('The username "admin" is reserved for system use')

      const resultRoot = validateUsername('ROOT')
      expect(typeof resultRoot).toBe('string')
      expect(resultRoot).toContain('The username "ROOT" is reserved for system use')
    })
  })

  describe('Developer Override Capabilities (resolveForbiddenUsernames)', () => {
    it('allows appending extra prohibited names via object { extra }', () => {
      const customOption: ForbiddenUsernamesOption = {
        extra: ['mycompany', 'internal_portal', 'acme_corp'],
      }
      const resolved = resolveForbiddenUsernames(customOption)

      // Retains default forbidden names
      expect(resolved.has('root')).toBe(true)
      expect(resolved.has('admin')).toBe(true)

      // Includes newly appended names
      expect(resolved.has('mycompany')).toBe(true)
      expect(resolved.has('internal_portal')).toBe(true)
      expect(resolved.has('acme_corp')).toBe(true)
    })

    it('allows excluding/whitelisting default names via object { exclude }', () => {
      const customOption: ForbiddenUsernamesOption = {
        exclude: ['demo', 'guest', 'test'],
      }
      const resolved = resolveForbiddenUsernames(customOption)

      // Excluded words are now permitted
      expect(resolved.has('demo')).toBe(false)
      expect(resolved.has('guest')).toBe(false)
      expect(resolved.has('test')).toBe(false)

      // Other default forbidden words remain blocked
      expect(resolved.has('admin')).toBe(true)
      expect(resolved.has('root')).toBe(true)
    })

    it('allows complete replacement of forbidden list via object { replace }', () => {
      const customOption: ForbiddenUsernamesOption = {
        replace: ['custom_forbidden_1', 'custom_forbidden_2'],
      }
      const resolved = resolveForbiddenUsernames(customOption)

      expect(resolved.size).toBe(2)
      expect(resolved.has('custom_forbidden_1')).toBe(true)
      expect(resolved.has('custom_forbidden_2')).toBe(true)
      expect(resolved.has('admin')).toBe(false)
      expect(resolved.has('root')).toBe(false)
    })

    it('allows array of strings as direct replacement list', () => {
      const customOption: ForbiddenUsernamesOption = ['banned1', 'banned2', 'banned3']
      const resolved = resolveForbiddenUsernames(customOption)

      expect(resolved.size).toBe(3)
      expect(resolved.has('banned1')).toBe(true)
      expect(resolved.has('admin')).toBe(false)
    })

    it('allows function callback transformation', () => {
      const customOption: ForbiddenUsernamesOption = (defaults) => {
        return defaults.filter((name) => name !== 'billing').concat(['custom_restricted'])
      }
      const resolved = resolveForbiddenUsernames(customOption)

      expect(resolved.has('billing')).toBe(false)
      expect(resolved.has('custom_restricted')).toBe(true)
      expect(resolved.has('admin')).toBe(true)
    })

    it('supports runtime overrides via setForbiddenUsernamesOverride', () => {
      setForbiddenUsernamesOverride({ extra: ['dynamic_restricted'] })
      expect(isForbiddenUsername('dynamic_restricted')).toBe(true)
      expect(isForbiddenUsername('root')).toBe(true)

      resetForbiddenUsernamesOverride()
      expect(isForbiddenUsername('dynamic_restricted')).toBe(false)
    })
  })

  describe('validateUsernameField validator', () => {
    it('returns true when value is empty or undefined', () => {
      expect(validateUsernameField(undefined, {} as any)).toBe(true)
      expect(validateUsernameField('', {} as any)).toBe(true)
    })

    it('returns true for a valid username', () => {
      expect(validateUsernameField('valid_user', {} as any)).toBe(true)
    })

    it('returns error string for a forbidden username', () => {
      const result = validateUsernameField('admin', {} as any)
      expect(typeof result).toBe('string')
      expect(result).toContain('reserved for system use')
    })
  })

  describe('validateUsernameHook Collection Hook (status 400 + ValidationError)', () => {
    it('throws ValidationError with path "username" and status 400 on forbidden username during creation', async () => {
      const mockReq = { payload: {} } as any

      try {
        await validateUsernameHook({
          data: { username: 'administrator' },
          operation: 'create',
          req: mockReq,
        } as any)
        expect.unreachable('Should have thrown ValidationError')
      } catch (err: any) {
        expect(err).toBeInstanceOf(ValidationError)
        expect(err.status).toBe(400)
        expect(err.data?.errors).toBeDefined()
        expect(err.data.errors).toHaveLength(1)
        expect(err.data.errors[0].path).toBe('username')
        expect(err.data.errors[0].message).toContain('reserved for system use')
      }
    })

    it('passes successfully on create when username is legitimate', async () => {
      const mockReq = { payload: {} } as any
      const data = { username: 'sarah_connor', email: 'sarah@example.com' }

      const result = await validateUsernameHook({
        data,
        operation: 'create',
        req: mockReq,
      } as any)

      expect(result).toEqual(data)
    })

    it('throws ValidationError on update when user changes username to a forbidden name', async () => {
      const mockReq = { payload: {} } as any

      try {
        await validateUsernameHook({
          data: { username: 'root' },
          originalDoc: { username: 'sarah_connor' },
          operation: 'update',
          req: mockReq,
        } as any)
        expect.unreachable('Should have thrown ValidationError on update')
      } catch (err: any) {
        expect(err).toBeInstanceOf(ValidationError)
        expect(err.status).toBe(400)
        expect(err.data?.errors[0].path).toBe('username')
        expect(err.data?.errors[0].message).toContain('The username "root" is reserved')
      }
    })

    it('does NOT validate or throw on update when username has not changed', async () => {
      const mockReq = { payload: {} } as any
      const data = { username: 'existing_user', name: 'New Name' }

      const result = await validateUsernameHook({
        data,
        originalDoc: { username: 'existing_user', name: 'Old Name' },
        operation: 'update',
        req: mockReq,
      } as any)

      expect(result).toEqual(data)
    })

    it('respects developer overrides configured on payload.config.custom', async () => {
      const customPayload = {
        config: {
          custom: {
            forbiddenUsernames: new Set(['brand_vip_name']),
          },
        },
      } as any

      // 'brand_vip_name' should now be blocked
      try {
        await validateUsernameHook({
          data: { username: 'brand_vip_name' },
          operation: 'create',
          req: { payload: customPayload } as any,
        } as any)
        expect.unreachable('Should have thrown for brand_vip_name')
      } catch (err: any) {
        expect(err).toBeInstanceOf(ValidationError)
        expect(err.status).toBe(400)
        expect(err.data?.errors[0].message).toContain('brand_vip_name')
      }
    })

    it('respects developer custom error messages via config.custom.forbiddenUsernameMessage', async () => {
      const customPayload = {
        config: {
          custom: {
            forbiddenUsernames: new Set(['restricted_handle']),
            forbiddenUsernameMessage: 'Handle "{username}" is strictly unavailable!',
          },
        },
      } as any

      try {
        await validateUsernameHook({
          data: { username: 'restricted_handle' },
          operation: 'create',
          req: { payload: customPayload } as any,
        } as any)
        expect.unreachable('Should have thrown')
      } catch (err: any) {
        expect(err).toBeInstanceOf(ValidationError)
        expect(err.data?.errors[0].message).toBe('Handle "restricted_handle" is strictly unavailable!')
      }
    })
  })

  describe('Developer Friendly Aliases & Disabling Options', () => {
    it('supports "add" and "include" as aliases for "extra"', () => {
      const resolvedAdd = resolveForbiddenUsernames({ add: ['alias_added_user'] })
      expect(resolvedAdd.has('alias_added_user')).toBe(true)
      expect(resolvedAdd.has('admin')).toBe(true)

      const resolvedInclude = resolveForbiddenUsernames({ include: ['included_user'] })
      expect(resolvedInclude.has('included_user')).toBe(true)
      expect(resolvedInclude.has('root')).toBe(true)
    })

    it('supports "remove" and "whitelist" as aliases for "exclude"', () => {
      const resolvedRemove = resolveForbiddenUsernames({ remove: ['admin', 'root'] })
      expect(resolvedRemove.has('admin')).toBe(false)
      expect(resolvedRemove.has('root')).toBe(false)
      expect(resolvedRemove.has('api')).toBe(true)

      const resolvedWhitelist = resolveForbiddenUsernames({ whitelist: ['billing', 'support'] })
      expect(resolvedWhitelist.has('billing')).toBe(false)
      expect(resolvedWhitelist.has('support')).toBe(false)
      expect(resolvedWhitelist.has('admin')).toBe(true)
    })

    it('supports passing a Set directly', () => {
      const customSet = new Set(['only_this_one'])
      const resolved = resolveForbiddenUsernames(customSet)
      expect(resolved.size).toBe(1)
      expect(resolved.has('only_this_one')).toBe(true)
      expect(resolved.has('admin')).toBe(false)
    })

    it('allows completely disabling via enabled: false or false', () => {
      const resolvedDisabledObj = resolveForbiddenUsernames({ enabled: false })
      expect(resolvedDisabledObj.size).toBe(0)
      expect(resolvedDisabledObj.has('admin')).toBe(false)

      const resolvedFalse = resolveForbiddenUsernames(false)
      expect(resolvedFalse.size).toBe(0)
      expect(resolvedFalse.has('root')).toBe(false)
    })

    it('supports custom error message callback in validateUsername', () => {
      const customMsg = (username: string) => `Oops! "${username}" cannot be registered.`
      const result = validateUsername('admin', undefined, customMsg)
      expect(result).toBe('Oops! "admin" cannot be registered.')
    })

    it('supports custom error message template string in validateUsername', () => {
      const customMsg = 'Custom error for @{username}!'
      const result = validateUsername('root', undefined, customMsg)
      expect(result).toBe('Custom error for @root!')
    })
  })
})
