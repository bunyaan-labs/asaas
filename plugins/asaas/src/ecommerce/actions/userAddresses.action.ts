'use server'

import { headers as getHeaders } from 'next/headers'
import { getServerSession } from '@delmaredigital/payload-better-auth'
import { getResolvedPayload } from '../../core/utils/getResolvedPayload'
import { enforceActionTwoFactorSetup } from '../../auth/endpoints/resolveRequestUser'
import {
  getUserAddresses,
  saveUserAddress,
  saveCheckoutAddresses,
  deleteUserAddress,
  type CustomerAddress,
  type UserAddressesResult,
} from '../services/userAddresses.service'

/**
 * Server action to get all saved addresses for the authenticated user.
 */
export async function getUserAddressesAction(): Promise<{
  success: boolean
  data?: UserAddressesResult
  error?: string
}> {
  try {
    const payload = await getResolvedPayload()
    const requestHeaders = await getHeaders()
    const session = await getServerSession(payload, requestHeaders)

    if (!session?.user?.id) {
      return {
        success: false,
        error: 'Not authenticated',
      }
    }

    const twoFactorGateCheck = await enforceActionTwoFactorSetup(payload, requestHeaders)
    if (twoFactorGateCheck.blocked) {
      return {
        success: false,
        error: twoFactorGateCheck.error,
      }
    }

    const result = await getUserAddresses(session.user.id)
    return {
      success: true,
      data: result,
    }
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Failed to retrieve addresses',
    }
  }
}

/**
 * Server action to save or update an individual user address.
 */
export async function saveUserAddressAction(params: {
  address: Partial<CustomerAddress>
  addressType?: 'billing' | 'shipping' | 'both'
  isDefault?: boolean
}): Promise<{
  success: boolean
  address?: CustomerAddress
  error?: string
}> {
  try {
    const payload = await getResolvedPayload()
    const requestHeaders = await getHeaders()
    const session = await getServerSession(payload, requestHeaders)

    if (!session?.user?.id) {
      return {
        success: false,
        error: 'You must be signed in to save addresses.',
      }
    }

    const twoFactorGateCheck = await enforceActionTwoFactorSetup(payload, requestHeaders)
    if (twoFactorGateCheck.blocked) {
      return {
        success: false,
        error: twoFactorGateCheck.error,
      }
    }

    const result = await saveUserAddress(
      session.user.id,
      params.address,
      params.addressType || 'both',
      params.isDefault ?? false,
    )

    return result
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Failed to save address',
    }
  }
}

/**
 * Server action invoked during checkout to persist confirmed addresses to the user's account.
 */
export async function saveCheckoutAddressesAction(params: {
  billingAddress: CustomerAddress
  shippingAddress: CustomerAddress
  sameAsBilling: boolean
  saveToAccount: boolean
}): Promise<{ success: boolean; error?: string }> {
  try {
    const payload = await getResolvedPayload()
    const requestHeaders = await getHeaders()
    const session = await getServerSession(payload, requestHeaders)

    const userId = session?.user?.id || null
    if (userId) {
      const twoFactorGateCheck = await enforceActionTwoFactorSetup(payload, requestHeaders)
      if (twoFactorGateCheck.blocked) {
        return {
          success: false,
          error: twoFactorGateCheck.error,
        }
      }
    }
    await saveCheckoutAddresses(
      userId,
      params.billingAddress,
      params.shippingAddress,
      params.sameAsBilling,
      params.saveToAccount,
    )

    return { success: true }
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Failed to persist checkout addresses',
    }
  }
}

/**
 * Server action to delete an address belonging to the authenticated user.
 */
export async function deleteUserAddressAction(params: {
  addressId: string
}): Promise<{ success: boolean; error?: string }> {
  try {
    const payload = await getResolvedPayload()
    const requestHeaders = await getHeaders()
    const session = await getServerSession(payload, requestHeaders)

    if (!session?.user?.id) {
      return {
        success: false,
        error: 'You must be signed in to delete addresses.',
      }
    }

    const twoFactorGateCheck = await enforceActionTwoFactorSetup(payload, requestHeaders)
    if (twoFactorGateCheck.blocked) {
      return {
        success: false,
        error: twoFactorGateCheck.error,
      }
    }

    const result = await deleteUserAddress(session.user.id, params.addressId)
    return result
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Failed to delete address',
    }
  }
}
