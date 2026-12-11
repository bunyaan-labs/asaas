import type { CollectionConfig } from 'payload'
import { Categories, Tags } from '@bunyaan/payload-categorization'
import { FAQs } from '@/content/collections/faq'
import { Announcements, ContactMedia, Newsletters, Subscribers } from '@bunyaan/payload-marketing'
import { PageMedia } from '@/content/collections/pageMedia'
import { PostMedia } from '@/content/collections/postMedia'
import { ProfileMedia } from '@/accounts/collections/profileMedia'
import { RichTextMedia } from '@/content/collections/richtextMedia'
import { Pages } from '@/content/collections/pages'
import { PageTemplates } from '@/content/collections/page-templates'
import { Users } from '@/accounts/collections/users'
import { Profiles } from '@/accounts/collections/profiles'
import { NotificationPreferences } from '@/accounts/collections/notificationPreferences'
import { Contacts } from '@/content/collections/contacts'
import { Posts } from '@/content/collections/posts'
import { IconMedia } from '@/content/collections/iconMedia'
import {
  BadgeMedia,
  Badges,
  createUserActivityLogsCollection,
  createUserBadgeProgressCollection,
} from '@bunyaan/payload-gamifications'
import { ReviewMedia } from '@/content/collections/reviewsMedia'
import { ActiveSessions, DeviceAnalytics, BrowserAnalytics } from '@/analytics'
import { ServiceMedia } from '@/reservations/collections/serviceMedia'
import { ProductMedia } from '@/ecommerce/collections/productsMedia'
import { ShippingZones } from '@/ecommerce/collections/shippingZones'
import { withUniqueUploadFilename } from '../core/hooks/ensureUniqueUploadFilename'

/**
 * Returns the full list of Asaas core collections.
 *
 * @param usersCollection - Slug of the collection that holds user documents.
 *   Passed through to the gamification collections so their `user` relationship
 *   fields point at the correct collection. Defaults to `'users'`.
 */
export function getAsaasCollections(usersCollection = 'users'): CollectionConfig[] {
  const collections: CollectionConfig[] = [
    Users,
    Profiles,
    NotificationPreferences,
    Pages,
    PageTemplates,
    FAQs,
    Posts,
    Announcements,

    PageMedia,
    ContactMedia,
    PostMedia,
    ProfileMedia,
    RichTextMedia,
    IconMedia,
    ProductMedia,

    Categories,
    Tags,
    Contacts,

    Newsletters,
    Subscribers,

    BadgeMedia,
    Badges,
    createUserBadgeProgressCollection(usersCollection),
    createUserActivityLogsCollection(usersCollection),
    ReviewMedia,
    ServiceMedia,
    ShippingZones,

    ActiveSessions,
    DeviceAnalytics,
    BrowserAnalytics,
  ]

  return collections.map((col) => {
    if (col.upload) {
      return withUniqueUploadFilename({
        ...col,
        admin: {
          ...col.admin,
          group: false,
        },
      })
    }
    return col
  })
}

/**
 * @deprecated Use `getAsaasCollections(usersCollection)` instead so the
 * gamification collections' `user` relationship field uses the correct
 * collection slug.
 *
 * This static export always uses `'users'` as the relationship target.
 */
export const asaasCollections: CollectionConfig[] = getAsaasCollections()
