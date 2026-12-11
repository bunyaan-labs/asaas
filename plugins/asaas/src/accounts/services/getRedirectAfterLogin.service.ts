import 'only-server'
import { getPageUrl } from '../../core/services/pageUrls.service'
import { DEFAULT_REDIRECT_AFTER_LOGIN } from '../constants'

/**
 * Server-only service to read the post-login redirect path dynamically from CMS settings.
 * Falls back to `DEFAULT_REDIRECT_AFTER_LOGIN` (`/account`) if the service is unavailable.
 */
export async function getRedirectAfterLoginService(): Promise<string> {
  try {
    return await getPageUrl('account')
  } catch {
    return DEFAULT_REDIRECT_AFTER_LOGIN
  }
}
