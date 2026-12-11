import { APIError } from 'payload'
import { hasAutosaveEnabled, hasDraftsEnabled } from 'payload/shared'
import { describe, expect, it, vi } from 'vitest'
import {
  asaasGamificationPlugin,
  Badges,
  createBadgesCollection,
} from '@bunyaan/payload-gamifications'

import { Badges as ReexportedBadges } from './gamifications'

describe('Gamification Badges create & drafts configuration', () => {
  it('enables drafts without autosave so clicking Create does not eagerly insert an empty draft', () => {
    expect(ReexportedBadges).toBe(Badges)
    expect(hasDraftsEnabled(Badges as any)).toBe(true)
    expect(hasAutosaveEnabled(Badges as any)).toBe(false)

    const customTargetBadges = createBadgesCollection(['products', 'services'])
    expect(hasDraftsEnabled(customTargetBadges as any)).toBe(true)
    expect(hasAutosaveEnabled(customTargetBadges as any)).toBe(false)

    const plugin = asaasGamificationPlugin({
      licenseKey: 'test-license',
      targetCollections: ['products', 'services'],
    })
    const config = plugin({ collections: [] } as any)
    const pluginBadges = (config as any).collections?.find((c: any) => c.slug === 'badges')

    expect(pluginBadges).toBeDefined()
    expect(hasDraftsEnabled(pluginBadges)).toBe(true)
    expect(hasAutosaveEnabled(pluginBadges)).toBe(false)
  })

  it('handles empty draft payloads cleanly in beforeValidate hooks without throwing or inventing a slug', async () => {
    const beforeValidateHooks = Badges.hooks?.beforeValidate ?? []
    expect(beforeValidateHooks.length).toBeGreaterThanOrEqual(2)

    const find = vi.fn().mockResolvedValue({ docs: [] })
    let currentData: Record<string, any> = {}

    for (const hook of beforeValidateHooks) {
      currentData =
        (await hook({
          data: currentData,
          req: { payload: { find } } as any,
          operation: 'create',
          originalDoc: undefined,
        } as any)) ?? currentData
    }

    expect(currentData).toEqual({})
    expect(find).not.toHaveBeenCalled()
  })

  it('generates slug from badge name and rejects conflicting activity/actionType/sortOrder rules', async () => {
    const beforeValidateHooks = Badges.hooks?.beforeValidate ?? []

    const findNoConflict = vi.fn().mockResolvedValue({ docs: [] })
    let validData: Record<string, any> = {
      name: 'First Purchase Hero!',
      generateSlug: true,
      activity: 'purchase_completed',
      actionType: 'count',
      sortOrder: 1,
    }

    for (const hook of beforeValidateHooks) {
      validData =
        (await hook({
          data: validData,
          req: { payload: { find: findNoConflict } } as any,
          operation: 'create',
          originalDoc: undefined,
        } as any)) ?? validData
    }

    expect(validData.slug).toBe('first-purchase-hero')
    expect(findNoConflict).toHaveBeenCalledTimes(1)

    const findWithConflict = vi.fn().mockResolvedValue({
      docs: [{ id: 'existing-badge-1', activity: 'purchase_completed', actionType: 'count', sortOrder: 1 }],
    })

    const duplicateData: Record<string, any> = {
      name: 'Duplicate Badge',
      generateSlug: true,
      activity: 'purchase_completed',
      actionType: 'count',
      sortOrder: 1,
    }

    let caughtError: unknown = null
    try {
      let stepData = duplicateData
      for (const hook of beforeValidateHooks) {
        stepData =
          (await hook({
            data: stepData,
            req: { payload: { find: findWithConflict } } as any,
            operation: 'create',
            originalDoc: undefined,
          } as any)) ?? stepData
      }
    } catch (err) {
      caughtError = err
    }

    expect(caughtError).toBeInstanceOf(APIError)
    expect((caughtError as APIError).status).toBe(400)
  })
})
