/**
 * Asaas Accounts & Authentication Subsystem
 *
 * Exported via @bunyaan/asaas/accounts or @bunyaan/asaas/export/accounts
 */

// ── Collections & Fields ────────────────────────────────────────────────────
export { Users, userFields } from '../accounts/collections/users'
export { Profiles, profileFields } from '../accounts/collections/profiles'
export { NotificationPreferences } from '../accounts/collections/notificationPreferences'
export { ProfileMedia } from '../accounts/collections/profileMedia'

// ── Forbidden Usernames Security & Validation ───────────────────────────────
export { default as defaultForbiddenUsernames } from '../accounts/forbiddenUsernames.json' with { type: 'json' }
export {
  resolveForbiddenUsernames,
  getForbiddenUsernames,
  isForbiddenUsername,
  validateUsername,
  validateUsernameField,
  validateUsernameHook,
  setForbiddenUsernamesOverride,
  resetForbiddenUsernamesOverride,
  activeForbiddenUsernamesSet,
  setActiveForbiddenUsernames,
  type ForbiddenUsernamesOption,
  type ForbiddenUsernamesDetailedOption,
} from '../accounts/utils/forbiddenUsernames'

// ── Constants & Helpers ─────────────────────────────────────────────────────
export { DEFAULT_REDIRECT_AFTER_LOGIN } from '../accounts/constants'
export { useRedirectAfterLogin, resolveRedirectAfterLogin } from '../accounts/utils/redirect'
export { getRedirectAfterLoginService } from '../accounts/services/getRedirectAfterLogin.service'

// ── Account Components & Views ──────────────────────────────────────────────
export { UserDashboard } from '../accounts/components/account/UserDashboard.client'
export {
  MyGiftCards,
  type MyGiftCardsProps,
} from '../accounts/components/account/MyGiftCards.client'
export {
  UserReviewsClient,
  type UserReviewsClientProps,
  type UserReviewItem,
} from '../accounts/components/account/UserReviews.client'
export { default as UserProfile } from '../accounts/components/UserProfile'
export { UserAvatar } from '../accounts/components/UserAvatar'
export {
  HeaderNotificationBell,
  type HeaderNotificationBellProps,
} from '../accounts/components/account/HeaderNotificationBell'

// ── Account Blocks ──────────────────────────────────────────────────────────
export { LoginBlock } from '../accounts/blocks/login/LoginBlock'
export { RegisterBlock } from '../accounts/blocks/register/RegisterBlock'
export { AccountBlock } from '../accounts/blocks/account/Component'
export { ProfileBlock } from '../accounts/blocks/profile/Component'
export { ForgotPasswordBlock } from '../accounts/blocks/forgot-password/Component'
export { ResetPasswordBlock } from '../accounts/blocks/reset-password/Component'
export {
  UserDashboardBlock,
  type UserDashboardBlockProps,
} from '../accounts/blocks/user-dashboard/Component'
export { OrderListBlock, type OrderListBlockProps } from '../accounts/blocks/order-list/Component'
export {
  AddressListBlock,
  type AddressListBlockProps,
} from '../accounts/blocks/address-list/Component'
export {
  NotificationsListBlock,
  type NotificationsListBlockProps,
} from '../accounts/blocks/notifications-list/Component'
export {
  BookingsListBlock,
  type BookingsListBlockProps,
} from '../accounts/blocks/bookings-list/Component'
export {
  FavouritesListBlock,
  type FavouritesListBlockProps,
} from '../accounts/blocks/favourites-list/Component'
export {
  GiftCardsListBlock,
  type GiftCardsListBlockProps,
} from '../accounts/blocks/gift-cards-list/Component'
export { GiftCardsListBlock as GiftCardsListBlockConfig } from '../accounts/blocks/gift-cards-list/config'
export { ReviewsList } from '../accounts/blocks/reviews-list/config'
export {
  ReviewsListBlock,
  type ReviewsListBlockProps,
} from '../accounts/blocks/reviews-list/Component'
export { deleteUserReviewAction } from '../accounts/actions/deleteUserReview.action'

// ── Admin Reset Password & Set User Password Actions & Services ─────────────
export { adminResetPasswordAction } from '../accounts/actions/adminResetPassword.action'
export {
  adminResetPasswordService,
  type AdminResetPasswordServiceArgs,
  type AdminResetPasswordResult,
} from '../accounts/services/adminResetPassword.service'
export { setUserPasswordAction } from '../accounts/actions/setUserPassword.action'
export {
  setUserPasswordService,
  type SetUserPasswordServiceArgs,
  type SetUserPasswordResult,
} from '../accounts/services/setUserPassword.service'
export { ResetPasswordButton } from '../accounts/admin/reset-password-button/ResetPasswordButton'
export { ResetPasswordButtonClient } from '../accounts/admin/reset-password-button/ResetPasswordButton.client'
export { TwoFactor } from '../accounts/blocks/two-factor/config'
export {
  TwoFactorChallengeBlock,
  type TwoFactorChallengeBlockProps,
} from '../accounts/blocks/two-factor/TwoFactorChallengeBlock'
export { TwoFactorSetup } from '../accounts/blocks/two-factor-setup/config'
export {
  TwoFactorSetupBlock,
  type TwoFactorSetupBlockProps,
} from '../accounts/blocks/two-factor-setup/TwoFactorSetupBlock'
export { AccountSecurity } from '../accounts/blocks/account-security/config'
export {
  AccountSecurityBlock,
  type AccountSecurityBlockProps,
} from '../accounts/blocks/account-security/AccountSecurityBlock'
