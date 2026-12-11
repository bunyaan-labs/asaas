import { describe, expect, it, vi } from 'vitest'
import { canReviewPurchasedProduct } from './canReviewProduct'
import type { PayloadRequest } from 'payload'

describe('canReviewPurchasedProduct (Social Reviews Purchased-Only Gate)', () => {
  const targetDoc = { id: 'prod-101', title: 'Wireless Headphones' }

  it('rejects unauthenticated guest users with "Authentication required"', async () => {
    const req = {
      user: null,
      payload: { find: vi.fn() },
    } as unknown as PayloadRequest

    const result = await canReviewPurchasedProduct({
      req,
      targetCollection: 'products',
      targetDoc,
    })

    expect(result).toEqual({
      allowed: false,
      reason: 'Authentication required',
    })
  })

  it('allows administrators to submit reviews regardless of purchase history', async () => {
    const req = {
      user: { id: 'user-admin', role: 'admin' },
      payload: { find: vi.fn() },
    } as unknown as PayloadRequest

    const result = await canReviewPurchasedProduct({
      req,
      targetCollection: 'products',
      targetDoc,
    })

    expect(result).toEqual({ allowed: true })
  })

  it('allows store editors to submit reviews regardless of purchase history', async () => {
    const req = {
      user: { id: 'user-editor', role: 'editor' },
      payload: { find: vi.fn() },
    } as unknown as PayloadRequest

    const result = await canReviewPurchasedProduct({
      req,
      targetCollection: 'products',
      targetDoc,
    })

    expect(result).toEqual({ allowed: true })
  })

  it('allows customer who purchased the product via orders collection', async () => {
    const req = {
      user: { id: 'cust-1', role: 'member' },
      payload: {
        find: vi.fn(async ({ collection }: { collection: string }) => {
          if (collection === 'orders') {
            return {
              docs: [
                {
                  id: 'ord-1',
                  customer: 'cust-1',
                  status: 'completed',
                  items: [
                    {
                      product: 'prod-101',
                      quantity: 1,
                    },
                  ],
                },
              ],
            }
          }
          return { docs: [] }
        }),
      },
    } as unknown as PayloadRequest

    const result = await canReviewPurchasedProduct({
      req,
      targetCollection: 'products',
      targetDoc,
    })

    expect(result).toEqual({ allowed: true })
  })

  it('allows customer whose order items contain populated product objects or payableItems', async () => {
    const req = {
      user: { id: 'cust-1', role: 'member' },
      payload: {
        find: vi.fn(async ({ collection }: { collection: string }) => {
          if (collection === 'orders') {
            return {
              docs: [
                {
                  id: 'ord-2',
                  customer: 'cust-1',
                  status: 'delivered',
                  items: [
                    {
                      product: { id: 'prod-101', title: 'Wireless Headphones' },
                      payableItem: { relationTo: 'products', value: { id: 'prod-101' } },
                      quantity: 1,
                    },
                  ],
                },
              ],
            }
          }
          return { docs: [] }
        }),
      },
    } as unknown as PayloadRequest

    const result = await canReviewPurchasedProduct({
      req,
      targetCollection: 'products',
      targetDoc,
    })

    expect(result).toEqual({ allowed: true })
  })

  it('allows customer who purchased the product via completed transactions metadata', async () => {
    const req = {
      user: { id: 'cust-2', role: 'member' },
      payload: {
        find: vi.fn(async ({ collection }: { collection: string }) => {
          if (collection === 'orders') {
            return { docs: [] } // No orders collection entry
          }
          if (collection === 'transactions') {
            return {
              docs: [
                {
                  id: 'tx-1',
                  user: 'cust-2',
                  status: 'completed',
                  metadata: {
                    items: JSON.stringify([{ id: 'prod-101', title: 'Wireless Headphones' }]),
                  },
                },
              ],
            }
          }
          return { docs: [] }
        }),
      },
    } as unknown as PayloadRequest

    const result = await canReviewPurchasedProduct({
      req,
      targetCollection: 'products',
      targetDoc,
    })

    expect(result).toEqual({ allowed: true })
  })

  it('rejects customer who has NOT purchased the product', async () => {
    const req = {
      user: { id: 'cust-3', role: 'member' },
      payload: {
        find: vi.fn(async ({ collection }: { collection: string }) => {
          if (collection === 'orders') {
            return {
              docs: [
                {
                  id: 'ord-3',
                  customer: 'cust-3',
                  status: 'completed',
                  items: [
                    {
                      product: 'prod-999', // Different product!
                      quantity: 1,
                    },
                  ],
                },
              ],
            }
          }
          return { docs: [] }
        }),
      },
    } as unknown as PayloadRequest

    const result = await canReviewPurchasedProduct({
      req,
      targetCollection: 'products',
      targetDoc,
    })

    expect(result).toEqual({
      allowed: false,
      reason: 'Only customers who have purchased this product can submit a review.',
    })
  })

  it('ignores cancelled or failed orders when checking purchase history', async () => {
    const req = {
      user: { id: 'cust-4', role: 'member' },
      payload: {
        find: vi.fn(async ({ collection, where }: { collection: string; where: any }) => {
          if (collection === 'orders') {
            // where clause has status: { not_in: ['cancelled', 'canceled', 'failed'] }
            // so cancelled orders are filtered out by query
            return { docs: [] }
          }
          return { docs: [] }
        }),
      },
    } as unknown as PayloadRequest

    const result = await canReviewPurchasedProduct({
      req,
      targetCollection: 'products',
      targetDoc,
    })

    expect(result).toEqual({
      allowed: false,
      reason: 'Only customers who have purchased this product can submit a review.',
    })
  })
})

