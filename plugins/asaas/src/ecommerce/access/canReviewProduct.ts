import type { SocialFeatureAccessFn } from '@bunyaan/payload-social'
import { getRoleChecks } from '../../auth/roleChecks'
import { ASAAS_SLUGS } from '../../payments/adapters/asaas/constants'

/**
 * Access control function for the Social plugin on products collection.
 * Ensures that only authenticated customers who have actually purchased
 * the product (in an active/completed order or transaction) can submit a review.
 * Administrators and store managers retain review access for testing and management.
 */
export const canReviewPurchasedProduct: SocialFeatureAccessFn = async ({
  req,
  targetCollection,
  targetDoc,
}) => {
  const user = req.user
  if (!user) {
    return {
      allowed: false,
      reason: 'Authentication required',
    }
  }

  // 1. Administrators and store editors can always review for testing & store management
  const roleChecks = getRoleChecks()
  if (roleChecks.isAdmin(user) || roleChecks.isEditor(user)) {
    return { allowed: true }
  }

  const userId = String(user.id || (user as any)._id || '')
  const productId = String(targetDoc?.id || (targetDoc as any)?._id || '')

  if (!userId || !productId) {
    return {
      allowed: false,
      reason: 'Product ID or User ID is missing.',
    }
  }

  // 2. Query Orders collection for this customer
  try {
    const ordersResult = await req.payload.find({
      collection: 'orders' as any,
      where: {
        and: [
          { customer: { equals: userId } },
          {
            status: {
              not_in: ['cancelled', 'canceled', 'failed'],
            },
          },
        ],
      },
      depth: 1,
      limit: 100,
      overrideAccess: true,
      req,
    })

    const orders = ordersResult?.docs || []
    for (const order of orders) {
      const items = (order as any).items
      if (Array.isArray(items)) {
        for (const item of items) {
          const itemProdId =
            typeof item.product === 'object' && item.product !== null
              ? String(item.product.id || item.product._id || '')
              : String(item.product || '')

          const payableValue =
            typeof item.payableItem === 'object' && item.payableItem !== null
              ? String(item.payableItem.value?.id || item.payableItem.value || '')
              : ''

          const directId = String((item as any).id || (item as any).productId || '')

          if (
            (itemProdId && itemProdId === productId) ||
            (payableValue && payableValue === productId) ||
            (directId && directId === productId)
          ) {
            return { allowed: true }
          }
        }
      }
    }
  } catch (err) {
    req.payload.logger?.warn?.(`[canReviewPurchasedProduct] Error inspecting orders: ${err}`)
  }

  // 3. Fallback: Query completed Transactions for this customer
  try {
    const txResult = await req.payload.find({
      collection: ASAAS_SLUGS.transactions,
      where: {
        and: [
          { user: { equals: userId } },
          {
            status: {
              in: ['completed', 'succeeded'],
            },
          },
        ],
      },
      depth: 0,
      limit: 100,
      overrideAccess: true,
      req,
    })

    const transactions = txResult?.docs || []
    for (const tx of transactions) {
      const metadata = (tx as any).metadata || {}
      if (metadata.items) {
        try {
          const rawItems =
            typeof metadata.items === 'string' ? JSON.parse(metadata.items) : metadata.items
          if (Array.isArray(rawItems)) {
            for (const item of rawItems) {
              const id = String(item.id || item.productId || '')
              if (id === productId) {
                return { allowed: true }
              }
            }
          }
        } catch {
          // Ignore JSON parse errors
        }
      }
    }
  } catch {
    // Ignore if transactions collection not present
  }

  return {
    allowed: false,
    reason: 'Only customers who have purchased this product can submit a review.',
  }
}

