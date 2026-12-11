'use server'

import { getPayload, type Payload } from 'payload'
import { getRoleChecks } from './auth/roleChecks'
import { getAdminActionConfig } from './pluginState'
import { searchTags, createTag } from './tag.service'
import type { TagData } from './types'

/**
 * Gets a Payload client for tag admin actions.
 * Tries the plugin config promise first, then falls back to @payload-config.
 */
async function getPayloadClient(): Promise<Payload> {
  const configPromise = getAdminActionConfig()
  if (configPromise) {
    const config = await configPromise
    return await getPayload({ config })
  }

  try {
    // @ts-ignore
    const config = await import('@payload-config').then((m) => m.default || m)
    return await getPayload({ config })
  } catch {
    throw new Error(
      '[payload-categorization] Tag admin actions require Payload config. ' +
        'Make sure categorizationPlugin is properly initialized in your payload.config.ts.',
    )
  }
}

/**
 * Authenticates the current request and returns the user.
 */
async function authenticateRequest(payload: Payload): Promise<any> {
  try {
    const { headers: getHeaders } = await import('next/headers')
    const headers = await getHeaders()
    const authRes = await payload.auth({ headers })
    return authRes.user
  } catch {
    return null
  }
}

/**
 * Searches tags for autocomplete in TagField.
 */
export async function searchTagsAdminAction(
  query = '',
  limit = 10,
): Promise<{ success: boolean; data?: TagData[]; error?: string }> {
  try {
    const payload = await getPayloadClient()
    const tags = await searchTags({ query, limit, payload })
    return { success: true, data: tags }
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Failed to search tags',
    }
  }
}

/**
 * Creates a new tag from TagField autocomplete input.
 */
export async function createTagAdminAction(
  rawTag: string,
  color?: string,
): Promise<{ success: boolean; data?: TagData; error?: string }> {
  try {
    const payload = await getPayloadClient()
    const user = await authenticateRequest(payload)
    const { isEditor, isAdmin } = getRoleChecks()

    // If an authenticated user exists, verify they have editor/admin privileges
    if (user && !isAdmin(user) && !isEditor(user)) {
      return {
        success: false,
        error: 'Forbidden: You do not have permission to create tags.',
      }
    }

    const tag = await createTag({ tag: rawTag, color }, payload)
    return { success: true, data: tag }
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Failed to create tag',
    }
  }
}
