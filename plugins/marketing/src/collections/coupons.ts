import type { Access, CollectionConfig, Field, PayloadRequest } from 'payload'
import { adminOrEditor } from '../auth/roleChecks'
import { couponsLocales } from './coupons.locales'
import { COUPONS_COLLECTION_SLUG, normalizeCouponCode, validateCoupon } from '../services/coupons'
import { rateLimit } from '../utils/rateLimit'

/**
 * Options for creating the Coupons collection.
 * Follows the same pattern as VouchersOptions for consistency.
 */
export interface CouponsOptions {
  /**
   * Slug of the users collection for relationships (future user-specific coupons).
   * @default 'users'
   */
  usersCollection?: string
  /**
   * Custom access control for the collection.
   * When provided, overrides the default admin/editor access.
   */
  access?: {
    create?: Access
    read?: Access
    update?: Access
    delete?: Access
  }
  /**
   * Whether to include the validate endpoint.
   * @default true
   */
  includeValidateEndpoint?: boolean
}

/**
 * Essential fields for the Coupons collection.
 * These can be extended or used to create custom coupon collections.
 */
export const couponsBaseFields: Field[] = [
  {
    name: 'code',
    type: 'text',
    label: couponsLocales.labelCode,
    required: true,
    unique: true,
    index: true,
    maxLength: 50,
    hooks: {
      beforeValidate: [
        ({ value }) => {
          if (typeof value === 'string') {
            return normalizeCouponCode(value)
          }
          return value
        },
      ],
    },
    validate: (value: unknown) => {
      if (typeof value !== 'string' || normalizeCouponCode(value).length === 0) {
        return 'Coupon code is required.'
      }
      return true
    },
    admin: {
      description: couponsLocales.descriptionCode,
    },
  },
  {
    type: 'row',
    fields: [
      {
        name: 'type',
        type: 'select',
        label: couponsLocales.labelType,
        required: true,
        defaultValue: 'percentage',
        options: [
          { label: couponsLocales.optionPercentage, value: 'percentage' },
          { label: couponsLocales.optionFixed, value: 'fixed' },
        ],
        admin: {
          width: '50%',
        },
      },
      {
        name: 'value',
        type: 'number',
        label: couponsLocales.labelValue,
        required: true,
        min: 0,
        validate: (value: unknown, { siblingData }: { siblingData?: Record<string, any> }) => {
          if (typeof value !== 'number' || !Number.isFinite(value)) {
            return 'Discount value is required.'
          }
          if (value < 0) {
            return 'Discount value must be 0 or greater.'
          }
          if (siblingData?.type === 'percentage' && value > 100) {
            return 'Percentage discount cannot exceed 100.'
          }
          return true
        },
        admin: {
          width: '50%',
          description: couponsLocales.descriptionValue,
        },
      },
    ],
  },
  {
    name: 'minOrderAmount',
    type: 'number',
    label: couponsLocales.labelMinOrderAmount,
    min: 0,
    validate: (value: unknown) => {
      if (value === null || value === undefined || value === '') return true
      if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
        return 'Minimum order amount must be 0 or greater.'
      }
      return true
    },
    admin: {
      description: couponsLocales.descriptionMinOrderAmount,
    },
  },
  {
    name: 'isActive',
    type: 'checkbox',
    label: couponsLocales.labelIsActive,
    defaultValue: true,
    admin: {
      position: 'sidebar',
    },
  },
  {
    name: 'startsAt',
    type: 'date',
    label: couponsLocales.labelStartsAt,
    admin: {
      position: 'sidebar',
      description: couponsLocales.descriptionStartsAt,
      date: {
        pickerAppearance: 'dayAndTime',
      },
    },
  },
  {
    name: 'expiresAt',
    type: 'date',
    label: couponsLocales.labelExpiresAt,
    validate: (value: unknown, { siblingData }: { siblingData?: Record<string, any> }) => {
      if (!value || !siblingData?.startsAt) return true
      const startsTime = new Date(siblingData.startsAt as string | number | Date).getTime()
      const expiresTime = new Date(value as string | number | Date).getTime()
      if (Number.isFinite(startsTime) && Number.isFinite(expiresTime) && expiresTime < startsTime) {
        return 'Expiration date must be on or after the start date.'
      }
      return true
    },
    admin: {
      position: 'sidebar',
      description: couponsLocales.descriptionExpiresAt,
      date: {
        pickerAppearance: 'dayAndTime',
      },
    },
  },
  {
    name: 'maxUses',
    type: 'number',
    label: couponsLocales.labelMaxUses,
    min: 1,
    validate: (value: unknown) => {
      if (value === null || value === undefined || value === '') return true
      if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
        return 'Max uses must be a whole number of at least 1.'
      }
      return true
    },
    admin: {
      position: 'sidebar',
      description: couponsLocales.descriptionMaxUses,
    },
  },
  {
    name: 'usedCount',
    type: 'number',
    label: couponsLocales.labelUsedCount,
    defaultValue: 0,
    min: 0,
    admin: {
      position: 'sidebar',
      readOnly: true,
    },
  },
]

export function createCouponsFields(options: CouponsOptions = {}): Field[] {
  return [...couponsBaseFields]
}

/**
 * Creates optional relationship fields for user-specific coupons.
 * These are not included by default but can be added for implementations
 * that want to track which users have used which coupons.
 */
export function createCouponsRelationshipFields(usersCollection: string): Field[] {
  return [
    {
      name: 'usedBy',
      type: 'relationship',
      relationTo: usersCollection as 'users',
      label: couponsLocales.labelUsedBy ?? 'Used By',
      hasMany: true,
      admin: {
        position: 'sidebar',
        readOnly: true,
        description: couponsLocales.descriptionUsedBy ?? 'Users who have used this coupon.',
      },
    },
  ]
}

/**
 * Creates the Coupons collection config with the public `POST /api/coupons/validate` endpoint.
 *
 * This collection is completely standalone and can be used in any Payload CMS project
 * without depending on Asaas or Payload eCommerce plugins.
 *
 * @example
 * ```ts
 * // Basic usage
 * const coupons = createCouponsCollection()
 *
 * // With custom options
 * const coupons = createCouponsCollection({
 *   usersCollection: 'customers',
 *   includeValidateEndpoint: true,
 * })
 * ```
 */
export function createCouponsCollection(options: CouponsOptions = {}): CollectionConfig {
  const includeValidateEndpoint = options.includeValidateEndpoint !== false

  const endpoints: CollectionConfig['endpoints'] = []

  if (includeValidateEndpoint) {
    endpoints.push({
      path: '/validate',
      method: 'post',
      handler: async (req: PayloadRequest): Promise<Response> => {
        // ── Rate limiting: 10 requests / minute per IP (fixes Issue #2) ───
        // Prevents brute-force coupon enumeration and DoS attacks.
        const ip =
          req.headers?.get?.('x-forwarded-for')?.split(',')[0]?.trim() ||
          req.headers?.get?.('x-real-ip') ||
          'anonymous'

        const { allowed, retryAfter } = rateLimit(ip, 'coupon-validate', {
          maxRequests: 10,
          windowMs: 60_000,
        })

        if (!allowed) {
          return Response.json(
            {
              valid: false,
              error: `Too many requests. Please try again in ${retryAfter} seconds.`,
            },
            { status: 429, headers: { 'Retry-After': String(retryAfter) } },
          )
        }

        try {
          let body: Record<string, unknown> | null = null
          if (typeof req.json === 'function') {
            body = (await req.json().catch(() => null)) as Record<string, unknown> | null
          } else if (req.data && typeof req.data === 'object') {
            body = req.data as Record<string, unknown>
          }

          if (!body || typeof body !== 'object') {
            return Response.json(
              { valid: false, error: 'Invalid request body. Expected { code, subtotal }.' },
              { status: 400 },
            )
          }

          const result = await validateCoupon({
            payload: req.payload,
            code: body.code,
            subtotal: body.subtotal,
          })

          if (!result.valid) {
            return Response.json({ valid: false, error: result.error }, { status: 200 })
          }

          return Response.json(
            {
              valid: true,
              code: result.code,
              type: result.type,
              value: result.value,
              discountAmount: result.discountAmount,
              newSubtotal: result.newSubtotal,
            },
            { status: 200 },
          )
        } catch {
          return Response.json(
            { valid: false, error: 'Unable to validate coupon code right now.' },
            { status: 500 },
          )
        }
      },
    })
  }

  return {
    slug: COUPONS_COLLECTION_SLUG,
    labels: {
      singular: couponsLocales.singularCoupon,
      plural: couponsLocales.pluralCoupons,
    },
    admin: {
      useAsTitle: 'code',
      defaultColumns: [
        'code',
        'type',
        'value',
        'isActive',
        'usedCount',
        'maxUses',
        'startsAt',
        'expiresAt',
      ],
      group: couponsLocales.groupMarketing,
    },
    access: options.access ?? {
      create: adminOrEditor,
      read: adminOrEditor,
      update: adminOrEditor,
      delete: adminOrEditor,
    },
    fields: createCouponsFields(options),
    timestamps: true,
    hooks: {
      beforeValidate: [
        ({ data }) => {
          if (data && typeof data.code === 'string') {
            data.code = normalizeCouponCode(data.code)
          }
          return data
        },
      ],
    },
    endpoints,
  }
}

export const Coupons: CollectionConfig = createCouponsCollection()

export default Coupons
