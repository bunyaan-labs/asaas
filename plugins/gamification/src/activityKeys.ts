import { activityLocales } from './activityKeys.locales'

export const activityKeys = [
  'daily_login',
  'donation',
  'top_rank',
  'user_referral',
  'course_completed',
  'button_click',
  'share_content',
  'order_placed',
  'product_purchased',
  'total_purchases',
  'service_booked',
  'live_session_attended',
  'live_super_chat',
] as const

export type ActivityKey = (typeof activityKeys)[number]

export const gamificationActivityOptions: {
  label: { en: string; ar: string }
  value: ActivityKey
}[] = [
  { label: activityLocales.labelDailyLogin, value: 'daily_login' },
  { label: activityLocales.labelDonation, value: 'donation' },
  { label: activityLocales.labelTopRank, value: 'top_rank' },
  { label: activityLocales.labelUserReferral, value: 'user_referral' },
  { label: activityLocales.labelCourseCompleted, value: 'course_completed' },
  { label: activityLocales.labelButtonClick, value: 'button_click' },
  { label: activityLocales.labelShareContent, value: 'share_content' },
  { label: activityLocales.labelOrderPlaced, value: 'order_placed' },
  { label: activityLocales.labelProductPurchased, value: 'product_purchased' },
  { label: activityLocales.labelTotalPurchases, value: 'total_purchases' },
  { label: activityLocales.labelServiceBooked, value: 'service_booked' },
  { label: activityLocales.labelLiveSessionAttended, value: 'live_session_attended' },
  { label: activityLocales.labelLiveSuperChat, value: 'live_super_chat' },
]
