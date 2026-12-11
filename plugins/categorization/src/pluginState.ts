/**
 * Plugin state module for tracking whether the categorization plugin is enabled.
 * This allows dependent functions like categoryField() to behave correctly
 * when the plugin is disabled.
 */

let _isEnabled = true
let _isInitialized = false
let _adminConfigPromise: Promise<any> | null = null

/**
 * Called by the plugin during initialization to set the enabled state.
 * @internal
 */
export function setPluginEnabled(enabled: boolean): void {
  _isEnabled = enabled
  _isInitialized = true
}

/**
 * Stores the Payload config promise for admin actions.
 * @internal
 */
export function setAdminActionConfig(configPromise: Promise<any>): void {
  _adminConfigPromise = configPromise
}

/**
 * Gets the Payload config promise for admin actions.
 * @internal
 */
export function getAdminActionConfig(): Promise<any> | null {
  return _adminConfigPromise
}

/**
 * Returns whether the categorization plugin is enabled.
 * 
 * Use this to conditionally include category-related functionality:
 * ```typescript
 * import { isPluginEnabled, categoryField } from '@bunyaan/payload-categorization'
 * 
 * const fields = [
 *   { name: 'title', type: 'text' },
 *   // Only include category field if plugin is enabled
 *   ...(isPluginEnabled() ? [categoryField({ rootSlug: 'products' })] : []),
 * ]
 * ```
 */
export function isPluginEnabled(): boolean {
  return _isEnabled
}

/**
 * Returns whether the plugin has been initialized.
 * Useful for debugging to check if the plugin was added to the config.
 */
export function isPluginInitialized(): boolean {
  return _isInitialized
}

/**
 * Warns if the plugin has been explicitly disabled when using dependent functions.
 * @internal
 */
export function warnIfNotInitialized(_functionName: string): void {
  // In Payload CMS, collections are statically defined before the plugin runs in buildConfig.
  // Suppress warnings during schema declaration.
}
