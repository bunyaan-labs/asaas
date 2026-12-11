import 'only-server'

import { getResolvedPayload } from '../../core/utils/getResolvedPayload'

export interface CustomerAddress {
  id?: string
  title?: string
  firstName: string
  lastName: string
  company?: string
  email?: string
  phone: string
  addressLine1: string
  addressLine2?: string
  city: string
  state?: string
  postalCode: string
  country: string
  addressType?: 'billing' | 'shipping' | 'both'
  isDefault?: boolean
}

export interface UserAddressesResult {
  billingAddress: CustomerAddress | null
  shippingAddress: CustomerAddress | null
  addresses: CustomerAddress[]
  userProfile?: {
    name?: string
    email?: string
    phone?: string
    city?: string
    country?: string
  }
}

/**
 * Retrieves all saved addresses for a given user ID,
 * automatically identifying the default billing and shipping addresses.
 */
export async function getUserAddresses(userId: string): Promise<UserAddressesResult> {
  const payload = await getResolvedPayload()

  if (!userId) {
    return {
      billingAddress: null,
      shippingAddress: null,
      addresses: [],
    }
  }

  // 1. Fetch user's basic details and profile for fallback defaults
  let userProfile: UserAddressesResult['userProfile'] = undefined
  try {
    const userDoc = await payload.findByID({
      collection: 'users',
      id: userId,
      depth: 0,
    })

    const profileDocs = await payload.find({
      collection: 'profiles',
      where: {
        user: { equals: userId },
      },
      limit: 1,
      depth: 0,
    })

    const profile = profileDocs.docs[0] as any
    userProfile = {
      name: userDoc?.name || profile?.fullName || profile?.displayName || '',
      email: userDoc?.email || '',
      phone: profile?.phone || '',
      city: profile?.city || '',
      country: profile?.country || '',
    }
  } catch (err) {
    payload.logger.warn(`[UserAddresses] Failed to load profile for ${userId}: ${err}`)
  }

  // 2. Query saved addresses from the addresses collection
  try {
    const addressDocs = await payload.find({
      collection: 'addresses' as any,
      where: {
        customer: { equals: userId },
      },
      limit: 50,
      sort: '-createdAt',
      depth: 0,
    })

    const formattedAddresses: CustomerAddress[] = addressDocs.docs.map((doc: any) => ({
      id: String(doc.id),
      title: doc.title || undefined,
      firstName: doc.firstName || '',
      lastName: doc.lastName || '',
      company: doc.company || undefined,
      phone: doc.phone || '',
      addressLine1: doc.addressLine1 || '',
      addressLine2: doc.addressLine2 || undefined,
      city: doc.city || '',
      state: doc.state || undefined,
      postalCode: doc.postalCode || '',
      country: doc.country || 'US',
      addressType: (doc.addressType as any) || 'both',
      isDefault: Boolean(doc.isDefault),
    }))

    // Find default or first matching billing address
    const billingAddress =
      formattedAddresses.find((a) => a.addressType === 'billing' && a.isDefault) ||
      formattedAddresses.find((a) => a.addressType === 'both' && a.isDefault) ||
      formattedAddresses.find((a) => a.addressType === 'billing' || a.addressType === 'both') ||
      formattedAddresses[0] ||
      null

    // Find default or first matching shipping address
    const shippingAddress =
      formattedAddresses.find((a) => a.addressType === 'shipping' && a.isDefault) ||
      formattedAddresses.find((a) => a.addressType === 'both' && a.isDefault) ||
      formattedAddresses.find((a) => a.addressType === 'shipping' || a.addressType === 'both') ||
      formattedAddresses[0] ||
      null

    return {
      billingAddress,
      shippingAddress,
      addresses: formattedAddresses,
      userProfile,
    }
  } catch (err) {
    payload.logger.error(`[UserAddresses] Error querying addresses: ${err}`)
    return {
      billingAddress: null,
      shippingAddress: null,
      addresses: [],
      userProfile,
    }
  }
}

/**
 * Saves or updates an address document for a specific user.
 */
export async function saveUserAddress(
  userId: string,
  address: Partial<CustomerAddress>,
  addressType: 'billing' | 'shipping' | 'both' = 'both',
  isDefault: boolean = false,
): Promise<{ success: boolean; address?: CustomerAddress; error?: string }> {
  const payload = await getResolvedPayload()

  if (!userId) {
    return { success: false, error: 'User is not authenticated' }
  }

  // Basic validation
  if (!address.addressLine1?.trim() || !address.city?.trim() || !address.phone?.trim()) {
    return { success: false, error: 'Address line, city, and phone number are required.' }
  }

  try {
    const addressData = {
      customer: userId,
      title:
        address.title?.trim() ||
        `${addressType === 'billing' ? 'Billing' : addressType === 'shipping' ? 'Shipping' : 'Primary'} Address`,
      firstName: address.firstName?.trim() || '',
      lastName: address.lastName?.trim() || '',
      company: address.company?.trim() || undefined,
      phone: address.phone?.trim() || '',
      addressLine1: address.addressLine1.trim(),
      addressLine2: address.addressLine2?.trim() || undefined,
      city: address.city.trim(),
      state: address.state?.trim() || undefined,
      postalCode: address.postalCode?.trim() || '',
      country: (address.country?.trim().toUpperCase() || 'US') as any,
      addressType,
      isDefault,
    }

    let resultDoc: any
    if (address.id) {
      // Verify ownership before updating
      const existing = await payload.findByID({
        collection: 'addresses' as any,
        id: address.id,
        depth: 0,
      })

      const ownerId = typeof existing?.customer === 'object' ? (existing.customer as any)?.id : existing?.customer
      if (String(ownerId) !== String(userId)) {
        return { success: false, error: 'Permission denied to edit this address.' }
      }

      resultDoc = await payload.update({
        collection: 'addresses' as any,
        id: address.id,
        data: addressData,
      })
    } else {
      resultDoc = await payload.create({
        collection: 'addresses' as any,
        data: addressData,
      })
    }

    // Also sync phone / city to profile if profile is missing them
    try {
      const profileDocs = await payload.find({
        collection: 'profiles',
        where: { user: { equals: userId } },
        limit: 1,
        depth: 0,
      })

      if (profileDocs.docs.length > 0) {
        const p = profileDocs.docs[0]
        const updates: Record<string, any> = {}
        if (!p.phone && address.phone) updates.phone = address.phone.trim()
        if (!p.city && address.city) updates.city = address.city.trim()
        if (!p.country && address.country) updates.country = address.country.trim()

        if (Object.keys(updates).length > 0) {
          await payload.update({
            collection: 'profiles',
            id: p.id,
            data: updates,
          })
        }
      }
    } catch {
      // Non-critical profile sync fallback
    }

    return {
      success: true,
      address: {
        id: String(resultDoc.id),
        title: resultDoc.title,
        firstName: resultDoc.firstName,
        lastName: resultDoc.lastName,
        company: resultDoc.company,
        phone: resultDoc.phone,
        addressLine1: resultDoc.addressLine1,
        addressLine2: resultDoc.addressLine2,
        city: resultDoc.city,
        state: resultDoc.state,
        postalCode: resultDoc.postalCode,
        country: resultDoc.country,
        addressType: resultDoc.addressType,
        isDefault: resultDoc.isDefault,
      },
    }
  } catch (err: any) {
    payload.logger.error(`[UserAddresses] Error saving address: ${err}`)
    return { success: false, error: err?.message || 'Failed to save address' }
  }
}

/**
 * Saves or updates checkout addresses when a user confirms or checks out.
 */
export async function saveCheckoutAddresses(
  userId: string | null | undefined,
  billingAddress: CustomerAddress,
  shippingAddress: CustomerAddress,
  sameAsBilling: boolean,
  saveToAccount: boolean,
): Promise<void> {
  if (!userId || !saveToAccount) return

  try {
    if (sameAsBilling) {
      // Single address used for both billing and shipping
      await saveUserAddress(
        userId,
        {
          ...billingAddress,
          title: billingAddress.title || 'Primary Address',
        },
        'both',
        true,
      )
    } else {
      // Separate billing and shipping addresses
      await saveUserAddress(
        userId,
        {
          ...billingAddress,
          title: billingAddress.title || 'Billing Address',
        },
        'billing',
        true,
      )

      await saveUserAddress(
        userId,
        {
          ...shippingAddress,
          title: shippingAddress.title || 'Shipping Address',
        },
        'shipping',
        true,
      )
    }
  } catch (err) {
    console.error('[UserAddresses] Failed to persist checkout addresses:', err)
  }
}

/**
 * Deletes a user address by ID.
 */
export async function deleteUserAddress(
  userId: string,
  addressId: string,
): Promise<{ success: boolean; error?: string }> {
  const payload = await getResolvedPayload()

  if (!userId || !addressId) {
    return { success: false, error: 'Invalid user or address ID' }
  }

  try {
    const existing = await payload.findByID({
      collection: 'addresses' as any,
      id: addressId,
      depth: 0,
    })

    const ownerId = typeof existing?.customer === 'object' ? (existing.customer as any)?.id : existing?.customer
    if (String(ownerId) !== String(userId)) {
      return { success: false, error: 'Permission denied to delete this address.' }
    }

    await payload.delete({
      collection: 'addresses' as any,
      id: addressId,
    })

    return { success: true }
  } catch (err: any) {
    payload.logger.error(`[UserAddresses] Delete error: ${err}`)
    return { success: false, error: err?.message || 'Failed to delete address' }
  }
}
