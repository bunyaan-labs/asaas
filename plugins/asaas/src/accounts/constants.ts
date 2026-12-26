/**
 * Static fallback path used before the settings global is accessible.
 * For dynamic resolution, use getPageUrl('account') from core/services/pageUrls.service.
 */
export const DEFAULT_REDIRECT_AFTER_LOGIN = '/my-account'
export const redirectToAfterLogin = DEFAULT_REDIRECT_AFTER_LOGIN
