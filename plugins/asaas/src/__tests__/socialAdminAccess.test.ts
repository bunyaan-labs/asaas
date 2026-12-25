import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import type { PayloadRequest } from 'payload'
import { configureRoleChecks, getRoleChecks } from '../auth/roleChecks'
import { createTestimonialsCollection } from '../../../social/src/collections/testimonials'
import { sanitizePluginConfig } from '../../../social/src/defaults'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

function makeReq(user: Record<string, unknown> | null): { req: PayloadRequest } {
  return {
    req: {
      user,
    } as unknown as PayloadRequest,
  }
}

describe('asaasPlugin -> @bunyaan/payload-social isAdmin adapter', () => {
  it('wires defaultSocial.isAdmin to unwrap req.user before calling resolvedRoleChecks.isAdmin', () => {
    const exportIndexSrc = fs.readFileSync(path.resolve(__dirname, '../export/index.ts'), 'utf8')
    expect(exportIndexSrc).toContain(
      'isAdmin: ({ req }: { req?: { user?: unknown } }) =>\n          resolvedRoleChecks.isAdmin(req?.user as any),',
    )
    expect(exportIndexSrc).not.toMatch(/defaultSocial\s*=[\s\S]*?isAdmin:\s*resolvedRoleChecks\.isAdmin\s*,/)
  })

  it('grants admin CRUD and field access on testimonials when isAdmin unwraps req.user', async () => {
    configureRoleChecks()
    const resolvedRoleChecks = getRoleChecks()

    const sanitized = sanitizePluginConfig({
      collections: {},
      collectionSlugs: { testimonials: 'social-testimonials' },
      isAdmin: ({ req }) => resolvedRoleChecks.isAdmin(req?.user as any),
    })

    const testimonials = createTestimonialsCollection(sanitized)

    const adminSingle = makeReq({ id: 'u1', role: 'admin' })
    const adminArray = makeReq({ id: 'u2', roles: ['admin'] })
    const member = makeReq({ id: 'u3', role: 'member' })
    const guest = makeReq(null)

    expect(await testimonials.access!.create!(adminSingle)).toBe(true)
    expect(await testimonials.access!.create!(adminArray)).toBe(true)
    expect(await testimonials.access!.create!(member)).toBe(false)
    expect(await testimonials.access!.create!(guest)).toBe(false)

    expect(await testimonials.access!.update!(adminSingle)).toBe(true)
    expect(await testimonials.access!.update!(member)).toBe(false)
    expect(await testimonials.access!.delete!(adminSingle)).toBe(true)
    expect(await testimonials.access!.delete!(member)).toBe(false)

    expect(await testimonials.access!.read!(adminSingle)).toBe(true)
    expect(await testimonials.access!.read!(member)).toEqual({ status: { equals: 'accepted' } })

    const invitedEmailField = testimonials.fields.find(
      (f) => 'name' in f && f.name === 'invitedEmail',
    ) as { access?: { read?: (args: { req: PayloadRequest }) => unknown } } | undefined
    expect(invitedEmailField?.access?.read?.(adminSingle)).toBe(true)
    expect(invitedEmailField?.access?.read?.(member)).toBe(false)
  })
})
