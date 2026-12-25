/**
 * Bundled & Ecosystem Plugins Re-exports
 *
 * Provided by @bunyaan/asaas/plugins so developers and host applications
 * never need to manually install or maintain external plugin dependencies,
 * and have complete control over plugin configuration and schema integration.
 */

// Official Payload CMS Plugins
export { redirectsPlugin } from '@payloadcms/plugin-redirects'
export { nestedDocsPlugin } from '@payloadcms/plugin-nested-docs'
export { seoPlugin } from '@payloadcms/plugin-seo'
export { formBuilderPlugin } from '@payloadcms/plugin-form-builder'
export { s3Storage } from '@payloadcms/storage-s3'
export { searchPlugin } from '@payloadcms/plugin-search'
export { stripePlugin } from '@payloadcms/plugin-stripe'
export { ecommercePlugin } from '@payloadcms/plugin-ecommerce'
export { importExportPlugin } from '@payloadcms/plugin-import-export'
export { sentryPlugin } from '@payloadcms/plugin-sentry'
export * as Sentry from '@sentry/nextjs'
export { mcpPlugin } from '@payloadcms/plugin-mcp'

// Standalone Bunyaan / Asaas Plugins
import { categorizationPlugin } from '@bunyaan/payload-categorization'
import { frontendEditorPlugin } from '@bunyaan/payload-frontend-editor'
import { gamificationPlugin } from '@bunyaan/payload-gamifications'
import { livekitPlugin } from '@bunyaan/payload-livekit'
import { marketingPlugin } from '@bunyaan/payload-marketing'
import { multisitesPlugin } from '@bunyaan/payload-multisites'
import { realtimePlugin } from '@bunyaan/payload-realtime'
import { payloadSocialPlugin, socialPlugin } from '@bunyaan/payload-social'

export {
  categorizationPlugin,
  frontendEditorPlugin,
  gamificationPlugin,
  livekitPlugin,
  marketingPlugin,
  multisitesPlugin,
  realtimePlugin,
  payloadSocialPlugin,
  socialPlugin,
}

// Ecosystem 3rd-Party & Reservation Plugins
export { betterAuthCollections, createBetterAuthPlugin } from '@delmaredigital/payload-better-auth'
export { payloadRelatedItems } from 'payload-plugin-related-items'
export {
  collectionActivityPlugin,
  createCollectionActivityPlugin,
  trackDeletionHook,
  type CollectionActivityPluginOptions,
} from '../../payload-config/plugins/collectionActivityPlugin'
export {
  reservePlugin,
  reservePlugin as asaasReservePlugin,
  createReservePlugin,
  defaultReservePluginOptions,
  type ReservePluginOptions,
  type ReservePluginConfig,
} from '../../reservations/reservePlugin'

// Dynamic Plugin Builders, S3 Storage Helpers & Default Configs
export {
  getPayloadOfficialPlugins,
  redirectsPluginOptions,
  nestedDocsPluginOptions,
  seoPluginOptions,
  formBuilderPluginOptions,
  s3StoragePluginOptions,
  searchPluginOptions,
  stripePluginOptions,
  ecommercePluginOptions,
  importExportPluginOptions,
  sentryPluginOptions,
  mcpPluginOptions,
  getS3FileURL,
  createS3CollectionConfig,
  type S3CollectionOptions,
  type RedirectsPluginOptions,
  type NestedDocsPluginOptions,
  type SeoPluginOptions,
  type FormBuilderPluginOptions,
  type S3StoragePluginOptions,
  type S3StorageOptions,
  type SearchPluginOptions,
  type StripePluginOptions,
  type EcommercePluginOptions,
  type ImportExportPluginOptions,
  type SentryPluginOptions,
  type McpPluginOptions,
  type RedirectsPluginOverrides,
  type NestedDocsPluginOverrides,
  type SeoPluginOverrides,
  type FormBuilderPluginOverrides,
  type S3StoragePluginOverrides,
  type SearchPluginOverrides,
  type StripePluginOverrides,
  type EcommercePluginOverrides,
  type ImportExportPluginOverrides,
  type SentryPluginOverrides,
  type McpPluginOverrides,
  type PayloadOfficialPluginOverrides,
  type PayloadOfficialPluginContext,
} from '../../payload-config/plugins/payloadOfficial'

export {
  getOtherPlugins,
  createDefaultBetterAuthPluginOptions,
  betterAuthCollectionsOptions,
  betterAuthPluginOptions,
  payloadRelatedItemsOptions,
  resolveBetterAuthCookiePrefix,
  resolvePayloadCookiePrefix,
  sanitizeCookiePrefix,
  type OtherPluginsOverrides,
  type OtherPluginsContext,
  type RelatedItemsPluginOverrides,
  type BetterAuthPluginOptions,
  type BetterAuthCollectionsOptions,
  type RelatedItemsPluginOptions,
} from '../../payload-config/plugins/others'

// Ecosystem & Standalone Bunyaan Plugin Types
export type CategorizationPluginOptions = Parameters<typeof categorizationPlugin>[0]
export type FrontendEditorPluginOptions = Parameters<typeof frontendEditorPlugin>[0]
export type GamificationPluginOptions = Parameters<typeof gamificationPlugin>[0]
export type LiveKitPluginOptions = Parameters<typeof livekitPlugin>[0]
export type MarketingPluginOptions = Parameters<typeof marketingPlugin>[0]
export type MultisitesPluginOptions = Parameters<typeof multisitesPlugin>[0]
export type RealtimePluginOptions = Parameters<typeof realtimePlugin>[0]
export type SocialPluginConfig = Parameters<typeof payloadSocialPlugin>[0]

// Collection, Global & Field Integration Helpers
export {
  defineSocialCollection,
  defineRelatedItemsCollection,
  createSearchBeforeSync,
  createNotificationHook,
  createGamificationHook,
  type RelatedItemsCollectionConfig,
  type SearchSyncOptions,
  type NotificationHookOptions,
  type GamificationHookOptions,
} from './helpers'

// Custom Schema Fields for Collections & Globals
export { seoField, seoTab, seoFields, type SeoFieldOptions } from '../fields/seo.field'
export {
  parentField,
  breadcrumbsField,
  type ParentFieldOptions,
  type BreadcrumbsFieldOptions,
} from '../fields/nestedDocs.field'
export { telephoneField, TelephoneField, phoneField } from '../../core/fields/phone.field'
