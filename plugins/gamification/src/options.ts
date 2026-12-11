export interface ResolvedGamificationOptions {
  sharesCollectionSlug: string
}

export const defaultGamificationOptions: ResolvedGamificationOptions = {
  sharesCollectionSlug: 'social-shares',
}

/**
 * @internal Module-level fallback — written once by the plugin factory at
 * config-build time. Do NOT read this in request handlers; use
 * `getGamificationConfigFromPayload(payload)` from `./utils/config` instead,
 * which reads from `payload.config.custom` and is safe for serverless /
 * multi-tenant environments.
 */
let _resolvedGamificationOptions: ResolvedGamificationOptions = {
  ...defaultGamificationOptions,
}

/**
 * @internal Called once by the plugin factory. Prefer storing config in
 * `config.custom.gamificationPlugin` and reading it back via
 * `getGamificationConfigFromPayload`.
 */
export function configureGamificationOptions(options?: { sharesCollectionSlug?: string }): void {
  if (!options) return
  _resolvedGamificationOptions = {
    sharesCollectionSlug:
      options.sharesCollectionSlug || defaultGamificationOptions.sharesCollectionSlug,
  }
}

/**
 * @deprecated Use `getGamificationConfigFromPayload(payload)` from
 * `'@bunyaan/payload-gamifications'` instead — it reads from
 * `payload.config.custom` and is safe in serverless environments.
 *
 * This function returns a module-level variable that is shared across all
 * requests and may hold stale or incorrect data in multi-tenant deployments.
 */
export function getGamificationOptions(): ResolvedGamificationOptions {
  return _resolvedGamificationOptions
}

/**
 * @deprecated Use `getSharesCollectionSlugFromPayload(payload)` from
 * `'@bunyaan/payload-gamifications'` instead.
 *
 * This function reads from a module-level variable and is unsafe for
 * serverless / multi-tenant environments.
 */
export function getSharesCollectionSlug(): string {
  return _resolvedGamificationOptions.sharesCollectionSlug
}
