/**
 * App-level wrappers for @/core server utilities.
 *
 * These inject `configPromise` from the host app's Payload config lazily so that
 * module initialization never triggers circular dependencies with @payload-config.
 */
import {
  getCachedGlobal as _getCachedGlobal,
  getCachedDocument as _getCachedDocument,
  getCachedRedirects as _getCachedRedirects,
  getRedirects as _getRedirects,
} from '../core/server'

function getConfigPromise(): Promise<any> {
  return import('@payload-config').then((m) => m.default || m)
}

export const getCachedGlobal = (slug: string, depth = 0) =>
  _getCachedGlobal(getConfigPromise(), slug, depth)

export const getCachedDocument = (collection: string, slug: string, depth = 0) =>
  _getCachedDocument(getConfigPromise(), collection, slug, depth)

export const getCachedRedirects = () => _getCachedRedirects(getConfigPromise())

export const getRedirects = (depth = 1) => _getRedirects(getConfigPromise(), depth)
