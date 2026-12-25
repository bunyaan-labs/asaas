import type { CollectionConfig } from 'payload'

/**
 * Marks an upload collection config so `withMediaRootStaticDir` is idempotent
 * even when `MEDIA_ROOT_FOLDER` matches an existing segment name (e.g. `media`).
 */
export const MEDIA_ROOT_APPLIED_SYMBOL = Symbol.for('@bunyaan/asaas/mediaRootApplied')

/**
 * Normalizes a `MEDIA_ROOT_FOLDER` value or storage prefix segment.
 *
 * Strips control characters, converts backslashes to forward slashes, trims
 * whitespace per segment, drops empty / `.` / `..` segments, and joins with `/`.
 *
 * Returns `''` when unset, empty, or containing no valid segments.
 */
export function normalizeMediaRootFolder(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return ''

  return raw
    // eslint-disable-next-line no-control-regex
    .replace(/[\x00-\x1f\x7f-\x9f]/g, '')
    .replace(/\\/g, '/')
    .split('/')
    .map((segment) => segment.trim())
    .filter((segment) => segment && segment !== '.' && segment !== '..')
    .join('/')
}

/**
 * Dynamically reads and normalizes `MEDIA_ROOT_FOLDER` from the given environment.
 * Always evaluated at call time (never cached at module load).
 */
export function getMediaRootFolder(
  env: Record<string, string | undefined> = typeof process !== 'undefined' ? process.env : {},
): string {
  return normalizeMediaRootFolder(env?.MEDIA_ROOT_FOLDER)
}

/**
 * Prepends `MEDIA_ROOT_FOLDER` (or an explicit `mediaRoot`) to an S3 object prefix.
 *
 * - Returns `prefix ?? ''` completely unchanged when no root folder is configured.
 * - Preserves a trailing `/` when present on `prefix`.
 * - Idempotent: never duplicates the root folder if already present at the start.
 */
export function applyMediaRootToPrefix(prefix?: string, mediaRoot?: string): string {
  const root = normalizeMediaRootFolder(mediaRoot !== undefined ? mediaRoot : getMediaRootFolder())
  if (!root) return prefix ?? ''

  const hadTrailingSlash = typeof prefix === 'string' && prefix.endsWith('/')
  const cleanPrefix = normalizeMediaRootFolder(prefix)

  if (!cleanPrefix) {
    return hadTrailingSlash ? `${root}/` : root
  }

  if (cleanPrefix === root || cleanPrefix.startsWith(`${root}/`)) {
    return hadTrailingSlash ? `${cleanPrefix}/` : cleanPrefix
  }

  return hadTrailingSlash ? `${root}/${cleanPrefix}/` : `${root}/${cleanPrefix}`
}

/**
 * Builds the default S3 prefix for a collection, scoped by `MEDIA_ROOT_FOLDER`
 * when configured and `dev/` when running in development.
 */
export function resolveDefaultS3Prefix(
  collectionSlug: string,
  options?: { nodeEnv?: string; mediaRoot?: string },
): string {
  const nodeEnv =
    options?.nodeEnv ?? (typeof process !== 'undefined' ? process.env.NODE_ENV : undefined)
  const base = nodeEnv === 'development' ? `dev/${collectionSlug}/` : `${collectionSlug}/`
  return applyMediaRootToPrefix(base, options?.mediaRoot)
}

/**
 * Inserts `MEDIA_ROOT_FOLDER` into a local filesystem `staticDir`.
 *
 * - Returns `staticDir` completely unchanged when no root folder is configured.
 * - If `staticDir` is empty/undefined, returns `<root>/<collectionSlug>`.
 * - If `staticDir` contains consecutive `public`/`media` segments, inserts `<root>`
 *   immediately after `public/media` (preserving any collection subfolder after it).
 * - Else if `staticDir` is relative and starts with `media`, inserts `<root>`
 *   immediately after `media`.
 * - Otherwise appends `<root>` at the end of `staticDir`.
 *
 * Uses pure string operations (no `node:path`) so this module stays browser-safe.
 */
export function applyMediaRootToStaticDir(
  staticDir: string | undefined,
  collectionSlug: string,
  mediaRoot?: string,
): string | undefined {
  const root = normalizeMediaRootFolder(mediaRoot !== undefined ? mediaRoot : getMediaRootFolder())
  if (!root) return staticDir

  const rootSegments = root.split('/')

  if (!staticDir || !staticDir.trim()) {
    const cleanSlug = normalizeMediaRootFolder(collectionSlug)
    return cleanSlug ? `${root}/${cleanSlug}` : root
  }

  const sep = staticDir.includes('\\') && !staticDir.includes('/') ? '\\' : '/'

  let absPrefix = ''
  let rest = staticDir

  const winDriveMatch = staticDir.match(/^[a-zA-Z]:[\\/]+/)
  const uncMatch = !winDriveMatch ? staticDir.match(/^\\\\[^\\]+[\\/]+[^\\]+[\\/]*/) : null
  const posixMatch = !winDriveMatch && !uncMatch ? staticDir.match(/^\/+/) : null

  if (winDriveMatch) {
    absPrefix = winDriveMatch[0]
    rest = staticDir.slice(absPrefix.length)
  } else if (uncMatch) {
    absPrefix = uncMatch[0]
    rest = staticDir.slice(absPrefix.length)
  } else if (posixMatch) {
    absPrefix = '/'
    rest = staticDir.slice(posixMatch[0].length)
  }

  const segments = rest
    .split(/[\\/]+/)
    .map((s) => s.trim())
    .filter(Boolean)

  let publicMediaIdx = -1
  for (let i = 0; i < segments.length - 1; i++) {
    if (segments[i].toLowerCase() === 'public' && segments[i + 1].toLowerCase() === 'media') {
      publicMediaIdx = i + 1
      break
    }
  }

  let nextSegments: string[]
  if (publicMediaIdx !== -1) {
    nextSegments = [
      ...segments.slice(0, publicMediaIdx + 1),
      ...rootSegments,
      ...segments.slice(publicMediaIdx + 1),
    ]
  } else if (!absPrefix && segments[0]?.toLowerCase() === 'media') {
    nextSegments = [segments[0], ...rootSegments, ...segments.slice(1)]
  } else {
    nextSegments = [...segments, ...rootSegments]
  }

  const joined = nextSegments.join(sep)
  if (absPrefix && !/[\\/]$/.test(absPrefix) && joined) {
    return `${absPrefix}${sep}${joined}`
  }
  return `${absPrefix}${joined}`
}

/**
 * Wraps an upload collection config so its `upload.staticDir` is scoped under
 * `MEDIA_ROOT_FOLDER` when set. Idempotent via `MEDIA_ROOT_APPLIED_SYMBOL`.
 */
export function withMediaRootStaticDir<T extends CollectionConfig>(
  collection: T,
  mediaRoot?: string,
): T {
  const root = normalizeMediaRootFolder(mediaRoot !== undefined ? mediaRoot : getMediaRootFolder())
  if (!root || !collection.upload) return collection

  const uploadObj = typeof collection.upload === 'object' ? collection.upload : {}
  if ((uploadObj as Record<symbol, unknown>)[MEDIA_ROOT_APPLIED_SYMBOL] === root) {
    return collection
  }

  const nextStaticDir = applyMediaRootToStaticDir(uploadObj.staticDir, collection.slug, root)

  return {
    ...collection,
    upload: {
      ...uploadObj,
      staticDir: nextStaticDir,
      [MEDIA_ROOT_APPLIED_SYMBOL]: root,
    },
  }
}
