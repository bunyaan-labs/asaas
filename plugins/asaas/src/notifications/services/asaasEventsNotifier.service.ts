import 'only-server'

export {
  notifyOrderPlaced,
  notifyBookingCreated,
  notifyRefundRaised,
  notifyRefundIssued,
  notifyBookingRescheduled,
  notifyBookingCancelled,
  notifyContactSubmitted,
  notifyPasswordChanged,
  type OrderPlacedNotificationArgs,
  type OrderPlacedNotificationItem,
  type OrderPlacedShippingAddress,
  type OrderPlacedDeliveryMethod,
  type BookingCreatedNotificationArgs,
  type RefundRaisedNotificationArgs,
  type RefundIssuedNotificationArgs,
  type BookingRescheduledNotificationArgs,
  type BookingCancelledNotificationArgs,
  type ContactSubmittedNotificationArgs,
  type PasswordChangedNotificationArgs,
} from '../presets'

export {
  sendAlertForAdmins,
  sendAlertNotification,
  addAlert,
  dispatchAlert,
  escapeHtml,
} from '@bunyaan/payload-realtime'
