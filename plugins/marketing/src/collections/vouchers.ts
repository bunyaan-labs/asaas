import type { CollectionConfig, Field, PayloadRequest } from 'payload'
import { adminOrEditor } from '../auth/roleChecks'
import { getRoleChecksFromPayload } from '../utils/config'
import { vouchersLocales } from './vouchers.locales'
import {
  voucherCurrenciesArrayField,
  voucherCurrencyLocales,
  isVoucherExhausted,
} from './vouchers.currencyFields'
import {
  VOUCHERS_COLLECTION_SLUG,
  normalizeVoucherCode,
  isValidVoucherCodeFormat,
  validateVoucher,
  redeemVoucher,
  getUserVouchers,
} from '../services/vouchers'
import { rateLimit } from '../utils/rateLimit'
import { getMarketingSettings, DEFAULT_VOUCHER_CODE_LENGTH } from '../globals/MarketingSettings'
import type { VoucherCurrencyBalance } from '../types'

/**
 * Options for creating the Vouchers collection.
 */
export interface VouchersOptions {
  /**
   * Slug of the users collection for relationships.
   * @default 'users'
   */
  usersCollection?: string
}

/**
 * Essential fields for the Vouchers collection.
 * These can be extended or used to create custom voucher collections.
 */
export const vouchersBaseFields: Field[] = [
  // ─── Admin Guidance UI Field ───────────────────────────────────────────────
  {
    name: 'currencyGuidance',
    type: 'ui',
    admin: {
      components: {
        Field:
          '@bunyaan/payload-marketing/admin/vouchers/VoucherCurrencyGuidance#VoucherCurrencyGuidance',
      },
    },
  },

  // ─── Code Field ────────────────────────────────────────────────────────────
  {
    name: 'code',
    type: 'text',
    label: vouchersLocales.labelCode,
    required: true,
    unique: true,
    index: true,
    hooks: {
      beforeValidate: [
        ({ value }) => {
          if (typeof value === 'string') {
            return normalizeVoucherCode(value)
          }
          return value
        },
      ],
      beforeChange: [
        async ({ value, req }) => {
          if (typeof value !== 'string') return value

          const normalized = normalizeVoucherCode(value)

          // Validate character format first
          if (!isValidVoucherCodeFormat(normalized)) {
            throw new Error(
              'Voucher code contains invalid characters. Use only A-Z (excluding B, I, L, O) and 2-9.',
            )
          }

          // Fetch configured code length from Marketing Settings
          let requiredLength = DEFAULT_VOUCHER_CODE_LENGTH
          try {
            const settings = await getMarketingSettings(req.payload)
            requiredLength = settings.voucherCodeLength || DEFAULT_VOUCHER_CODE_LENGTH
          } catch {
            // Use default on error
          }

          // Validate length matches configured setting
          if (normalized.length !== requiredLength) {
            throw new Error(
              `Voucher code must be exactly ${requiredLength} characters. Current length: ${normalized.length}.`,
            )
          }

          return normalized
        },
      ],
    },
    validate: (value: unknown) => {
      if (typeof value !== 'string' || normalizeVoucherCode(value).length === 0) {
        return 'Voucher code is required.'
      }
      // Basic format validation (length is validated in beforeChange hook with settings)
      if (!isValidVoucherCodeFormat(normalizeVoucherCode(value))) {
        return 'Voucher code contains invalid characters.'
      }
      return true
    },
    admin: {
      description: vouchersLocales.descriptionCode,
      components: {
        Field: '@bunyaan/payload-marketing/admin/vouchers/VoucherCodeField#VoucherCodeField',
      },
    },
  },

  // ─── Currencies Array Field ────────────────────────────────────────────────
  voucherCurrenciesArrayField(),

  // ─── Status Fields ─────────────────────────────────────────────────────────
  {
    name: 'isActive',
    type: 'checkbox',
    label: vouchersLocales.labelIsActive,
    defaultValue: true,
    admin: {
      position: 'sidebar',
      description: vouchersLocales.descriptionIsActive,
    },
  },
  {
    name: 'isUsed',
    type: 'checkbox',
    label: vouchersLocales.labelIsUsed,
    defaultValue: false,
    admin: {
      position: 'sidebar',
      readOnly: true,
      description: vouchersLocales.descriptionIsUsed,
    },
  },

  // ─── Date Fields ───────────────────────────────────────────────────────────
  {
    name: 'startsAt',
    type: 'date',
    label: vouchersLocales.labelStartsAt,
    admin: {
      position: 'sidebar',
      description: vouchersLocales.descriptionStartsAt,
      date: {
        pickerAppearance: 'dayAndTime',
      },
    },
  },
  {
    name: 'expiresAt',
    type: 'date',
    label: vouchersLocales.labelExpiresAt,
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
      description: vouchersLocales.descriptionExpiresAt,
      date: {
        pickerAppearance: 'dayAndTime',
      },
    },
  },
]

/**
 * Creates the relationship fields for the Vouchers collection.
 * Separated to allow customization of the users collection reference.
 */
export function createVouchersRelationshipFields(usersCollection: string): Field[] {
  return [
    // ─── User Assignment ───────────────────────────────────────────────────────
    {
      name: 'user',
      type: 'relationship',
      relationTo: usersCollection as 'users',
      label: vouchersLocales.labelUser,
      hasMany: false,
      admin: {
        position: 'sidebar',
        description: vouchersLocales.descriptionUser,
      },
    },
    {
      name: 'redeemedBy',
      type: 'relationship',
      relationTo: usersCollection as 'users',
      label: vouchersLocales.labelRedeemedBy,
      hasMany: false,
      admin: {
        position: 'sidebar',
        readOnly: true,
        description: vouchersLocales.descriptionRedeemedBy,
      },
    },

    // ─── Redemption History ────────────────────────────────────────────────────
    {
      name: 'redemptionHistory',
      type: 'array',
      label: vouchersLocales.labelRedemptionHistory,
      admin: {
        readOnly: true,
        description: vouchersLocales.descriptionRedemptionHistory,
        initCollapsed: true,
      },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'amount',
              type: 'number',
              label: vouchersLocales.labelRedemptionAmount,
              required: true,
              admin: {
                width: '33%',
                readOnly: true,
              },
            },
            {
              name: 'currency',
              type: 'text',
              label: vouchersLocales.labelRedemptionCurrency,
              required: true,
              admin: {
                width: '33%',
                readOnly: true,
              },
            },
            {
              name: 'redeemedAt',
              type: 'date',
              label: vouchersLocales.labelRedemptionDate,
              required: true,
              admin: {
                width: '34%',
                readOnly: true,
                date: {
                  pickerAppearance: 'dayAndTime',
                },
              },
            },
          ],
        },
        {
          type: 'row',
          fields: [
            {
              name: 'orderCollection',
              type: 'text',
              label: vouchersLocales.labelRedemptionOrderCollection,
              admin: {
                width: '50%',
                readOnly: true,
              },
            },
            {
              name: 'orderId',
              type: 'text',
              label: vouchersLocales.labelRedemptionOrderId,
              admin: {
                width: '50%',
                readOnly: true,
              },
            },
          ],
        },
        {
          name: 'redeemedBy',
          type: 'relationship',
          relationTo: usersCollection as 'users',
          label: vouchersLocales.labelRedemptionUser,
          hasMany: false,
          admin: {
            readOnly: true,
          },
        },
        {
          type: 'row',
          fields: [
            {
              name: 'balancesBefore',
              type: 'json',
              label: vouchersLocales.labelBalancesBefore,
              admin: {
                width: '50%',
                readOnly: true,
                description: {
                  en: 'All currency balances before redemption',
                  ar: 'أرصدة جميع العملات قبل الاستخدام',
                },
              },
            },
            {
              name: 'balancesAfter',
              type: 'json',
              label: vouchersLocales.labelBalancesAfter,
              admin: {
                width: '50%',
                readOnly: true,
                description: {
                  en: 'All currency balances after redemption',
                  ar: 'أرصدة جميع العملات بعد الاستخدام',
                },
              },
            },
          ],
        },
      ],
    },
  ]
}

/**
 * Creates all fields for the Vouchers collection.
 */
export function createVouchersFields(options: VouchersOptions = {}): Field[] {
  const usersCollection = options.usersCollection ?? 'users'

  const fields: Field[] = [
    ...vouchersBaseFields,
    ...createVouchersRelationshipFields(usersCollection),
  ]

  return fields
}

/**
 * Creates the Vouchers collection config with REST API endpoints.
 *
 * Endpoints:
 * - POST /api/vouchers/validate - Validate a voucher code and get applicable amount
 * - POST /api/vouchers/redeem - Redeem a voucher (deduct balance)
 * - GET /api/vouchers/user/:userId - Get vouchers for a user
 */
export function createVouchersCollection(options: VouchersOptions = {}): CollectionConfig {
  const usersCollection = options.usersCollection ?? 'users'

  return {
    slug: VOUCHERS_COLLECTION_SLUG,
    labels: {
      singular: vouchersLocales.singularVoucher,
      plural: vouchersLocales.pluralVouchers,
    },
    admin: {
      useAsTitle: 'code',
      defaultColumns: ['code', 'currencies', 'isActive', 'isUsed', 'user', 'expiresAt'],
      group: vouchersLocales.groupMarketing,
    },
    access: {
      create: adminOrEditor,
      read: adminOrEditor,
      update: adminOrEditor,
      delete: adminOrEditor,
    },
    fields: createVouchersFields({ usersCollection }),
    timestamps: true,
    hooks: {
      beforeValidate: [
        ({ data, operation }) => {
          if (!data) return data

          // Normalize the code
          if (typeof data.code === 'string') {
            data.code = normalizeVoucherCode(data.code)
          }

          // On create, set each currency's remainingBalance to its initialValue
          if (operation === 'create' && Array.isArray(data.currencies)) {
            data.currencies = data.currencies.map((entry: VoucherCurrencyBalance) => ({
              ...entry,
              remainingBalance:
                typeof entry.initialValue === 'number' && Number.isFinite(entry.initialValue)
                  ? entry.initialValue
                  : 0,
            }))
          }

          return data
        },
      ],
      beforeChange: [
        async ({ data, originalDoc, operation }) => {
          if (!data) return data

          // On update, enforce immutability of currencies and initialValues
          if (operation === 'update' && originalDoc) {
            const originalCurrencies = originalDoc.currencies || []
            const newCurrencies = data.currencies || []

            // Check if admin is trying to modify currencies
            if (Array.isArray(newCurrencies) && Array.isArray(originalCurrencies)) {
              // Prevent adding new currencies
              const originalCodes = new Set(
                originalCurrencies.map((c: VoucherCurrencyBalance) => c.currency),
              )
              const newCodes = newCurrencies.map((c: VoucherCurrencyBalance) => c.currency)

              for (const code of newCodes) {
                if (!originalCodes.has(code)) {
                  throw new Error('Cannot add new currencies after voucher creation.')
                }
              }

              // Prevent changing initialValue
              for (const newEntry of newCurrencies) {
                const original = originalCurrencies.find(
                  (o: VoucherCurrencyBalance) => o.currency === newEntry.currency,
                )
                if (
                  original &&
                  typeof newEntry.initialValue === 'number' &&
                  newEntry.initialValue !== original.initialValue
                ) {
                  throw new Error(
                    `Cannot modify initial value for ${newEntry.currency} after voucher creation.`,
                  )
                }
              }

              // Prevent removing currencies
              if (newCurrencies.length < originalCurrencies.length) {
                throw new Error('Cannot remove currencies after voucher creation.')
              }
            }
          }

          return data
        },
      ],
      afterChange: [
        async ({ doc, operation, req }) => {
          // Auto-set isUsed when all currencies have balance <= 0
          if (operation === 'update') {
            const exhausted = isVoucherExhausted(doc)
            if (exhausted && doc.isUsed !== true) {
              await req.payload.update({
                collection: VOUCHERS_COLLECTION_SLUG as any,
                id: doc.id,
                data: { isUsed: true } as any,
                overrideAccess: true,
              })
            }
          }
          return doc
        },
      ],
    },
    endpoints: [
      // ─── Validate Endpoint ───────────────────────────────────────────────────
      {
        path: '/validate',
        method: 'post',
        handler: async (req: PayloadRequest): Promise<Response> => {
          // Rate limiting: 10 requests / minute per IP
          const ip =
            req.headers?.get?.('x-forwarded-for')?.split(',')[0]?.trim() ||
            req.headers?.get?.('x-real-ip') ||
            'anonymous'

          const { allowed, retryAfter } = rateLimit(ip, 'voucher-validate', {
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
                {
                  valid: false,
                  error: 'Invalid request body. Expected { code, subtotal, currency }.',
                },
                { status: 400 },
              )
            }

            // Get user ID from session if available
            const userId = req.user?.id ? String(req.user.id) : (body.userId as string | undefined)

            // Get target currency (required for new multi-currency system)
            const targetCurrency = body.currency as string | undefined

            const result = await validateVoucher({
              payload: req.payload,
              code: body.code,
              subtotal: body.subtotal,
              userId,
              targetCurrency,
            })

            if (!result.valid) {
              return Response.json({ valid: false, error: result.error }, { status: 200 })
            }

            return Response.json(
              {
                valid: true,
                voucherId: result.voucherId,
                code: result.code,
                initialValue: result.initialValue,
                remainingBalance: result.remainingBalance,
                applicableAmount: result.applicableAmount,
                newBalance: result.newBalance,
                fullyRedeemed: result.fullyRedeemed,
                currency: result.currency,
                availableCurrencies: result.availableCurrencies,
              },
              { status: 200 },
            )
          } catch (err) {
            console.error('[Voucher Validate Error]', err)
            return Response.json(
              { valid: false, error: 'Unable to validate voucher code right now.' },
              { status: 500 },
            )
          }
        },
      },

      // ─── Redeem Endpoint ─────────────────────────────────────────────────────
      {
        path: '/redeem',
        method: 'post',
        handler: async (req: PayloadRequest): Promise<Response> => {
          // Rate limiting: 5 requests / minute per IP (more restrictive for redemptions)
          const ip =
            req.headers?.get?.('x-forwarded-for')?.split(',')[0]?.trim() ||
            req.headers?.get?.('x-real-ip') ||
            'anonymous'

          const { allowed, retryAfter } = rateLimit(ip, 'voucher-redeem', {
            maxRequests: 5,
            windowMs: 60_000,
          })

          if (!allowed) {
            return Response.json(
              {
                redeemed: false,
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
                {
                  redeemed: false,
                  error: 'Invalid request body. Expected { code, amount, currency, orderId? }.',
                },
                { status: 400 },
              )
            }

            // Get user ID from session if available
            const userId = req.user?.id ? String(req.user.id) : (body.userId as string | undefined)

            // Get currency (required for multi-currency redemption)
            const currency = body.currency as string | undefined

            const result = await redeemVoucher({
              payload: req.payload,
              code: body.code as string | undefined,
              voucherId: body.voucherId as string | undefined,
              amount: Number(body.amount),
              currency,
              userId,
              orderCollection: body.orderCollection as string | undefined,
              orderId: body.orderId as string | undefined,
            })

            if (!result.redeemed) {
              return Response.json({ redeemed: false, error: result.error }, { status: 200 })
            }

            return Response.json(
              {
                redeemed: true,
                voucherId: result.voucherId,
                amountDeducted: result.amountDeducted,
                currency: result.currency,
                balancesBefore: result.balancesBefore,
                balancesAfter: result.balancesAfter,
                fullyRedeemed: result.fullyRedeemed,
              },
              { status: 200 },
            )
          } catch (err) {
            console.error('[Voucher Redeem Error]', err)
            return Response.json(
              { redeemed: false, error: 'Unable to redeem voucher right now.' },
              { status: 500 },
            )
          }
        },
      },

      // ─── User Vouchers Endpoint ──────────────────────────────────────────────
      {
        path: '/user/:userId',
        method: 'get',
        handler: async (req: PayloadRequest): Promise<Response> => {
          try {
            const pathParts = req.url?.split('/') || []
            const userIdParam = pathParts[pathParts.length - 1]

            if (!userIdParam) {
              return Response.json(
                { vouchers: [], total: 0, error: 'User ID is required.' },
                { status: 400 },
              )
            }

            // Security: User can only fetch their own vouchers, admins can fetch any
            const currentUserId = req.user?.id ? String(req.user.id) : null
            const { isAdmin: checkIsAdmin } = getRoleChecksFromPayload(req.payload)
            const isAdmin = checkIsAdmin(req.user as any)

            if (!isAdmin && currentUserId !== userIdParam) {
              return Response.json(
                { vouchers: [], total: 0, error: 'Unauthorized to view these vouchers.' },
                { status: 403 },
              )
            }

            const url = new URL(req.url || '', 'http://localhost')
            const includeFullyRedeemed = url.searchParams.get('includeFullyRedeemed') !== 'false'
            const includeExpired = url.searchParams.get('includeExpired') !== 'false'

            const result = await getUserVouchers({
              payload: req.payload,
              userId: userIdParam,
              includeFullyRedeemed,
              includeExpired,
            })

            return Response.json(
              {
                vouchers: result.vouchers,
                total: result.total,
              },
              { status: 200 },
            )
          } catch (err) {
            console.error('[User Vouchers Error]', err)
            return Response.json(
              { vouchers: [], total: 0, error: 'Unable to fetch vouchers right now.' },
              { status: 500 },
            )
          }
        },
      },
    ],
  }
}

/**
 * Default Vouchers collection instance.
 * Uses 'users' as the users collection by default.
 */
export const Vouchers: CollectionConfig = createVouchersCollection()

export default Vouchers
