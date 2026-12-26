export interface AdminBadgeProps {
  label: string
  color?: string
}

export const adminConstants = {
  PREVIEW_COOKIE_NAME: 'payload-preview',
}

export { RelationalMediaPreview } from '../admin/components/RelationalMediaPreview'
export { RelationalMediaPreviewClient } from '../admin/components/RelationalMediaPreview.client'
export { MediaHubView } from '../core/media/MediaHubView'
export { MediaHubViewClient } from '../core/media/MediaHubView.client'
export {
  relationalMediaPreviewField,
  type RelationalMediaPreviewFieldOptions,
} from './fields/relationalMediaPreview.field'

export { FaviconUploader } from '../essentials/admin/FaviconUploader'
export { GenerateSitemapButton } from '../essentials/admin/GenerateSitemapButton.client'
export { SeedPagesButton } from '../essentials/admin/SeedPagesButton.client'
export { SeedContentButtons } from '../essentials/admin/SeedContentButtons.client'
export { uploadFaviconEndpoint } from '../admin/endpoints/uploadFaviconEndpoint'

// Dashboard Widgets Customization Registry
export {
  registerQuickAction,
  registerQuickActions,
  getRegisteredQuickActions,
  resetQuickActions,
  registerQuickStat,
  registerQuickStats,
  getRegisteredQuickStats,
  resetQuickStats,
  resolveLocalizedLabel,
  type QuickActionItem,
  type QuickStatItem,
  type QuickStatDetail,
  type DashboardWidgetCustomizations,
} from '../admin/widgets/widgetRegistry'

export { PageSlugStatus, type PageSlugStatusProps } from '../essentials/admin/PageSlugStatus'
export { RegisterRoleSecurityField } from '../accounts/admin/register-role-field/RegisterRoleSecurityField'
export {
  StoreCurrencySelectField,
  resetStoreCurrencyFieldCache,
} from '../core/admin/StoreCurrencySelectField'
export {
  PasteTextInput,
  readTextFromClipboard,
  type PasteTextInputProps,
  type PasteTextInputMessages,
  type PasteStatus,
  type PasteFeedbackKey,
  type ReadClipboardTextResult,
} from '../core/admin/PasteTextInput'
export {
  useAdminStoreCurrency,
  fetchAdminStoreCurrencyState,
  primeAdminStoreCurrencyCache,
  resetAdminStoreCurrencyCache,
  type AdminStoreCurrencyState,
  type AdminRoundingMode,
} from '../core/admin/useAdminStoreCurrency'
export {
  ProductPriceCell,
  ProductPriceSummaryField,
  ProductInventoryField,
  EmptyPriceSummaryField,
  resolveAdminProductPriceDisplay,
  primeProductPriceCellCache,
  resetProductPriceCellCache,
  type ProductPriceCellProps,
  type ProductPriceSummaryFieldProps,
  type AdminProductPriceDisplay,
} from '../ecommerce/admin/ProductPriceCell'
export {
  CurrencyPricingNotice,
  type CurrencyPricingNoticeProps,
} from '../ecommerce/admin/CurrencyPricingNotice'
export {
  SellThisProductToggleField,
  SellThisProductCell,
  type SellThisProductCellProps,
} from '../ecommerce/admin/SellThisProductToggleField'
export { ProductVariantsField } from '../ecommerce/admin/variants/ProductVariantsField'
export {
  ServicePricingCell,
  type ServicePricingCellProps,
} from '../reservations/admin/ServicePricingCell'
export {
  DepositAmountField,
  formatDepositDisplayValue,
  parseDepositInputToStoredValue,
  type DepositCalculationType,
} from '../reservations/admin/DepositAmountField'
export {
  MediaPreviewModal,
  MediaPreviewCell,
  MediaFileCell,
  MediaPreviewField,
  OfficeDocumentViewer,
  TextCodeViewer,
  withMediaPreview,
  createMediaPreviewField,
  createMediaFilenameField,
  getMediaType,
  getOfficeSubtype,
  resolveMediaUrl,
  resolvePreviewMediaUrl,
  formatFileSize,
  type MediaPreviewModalProps,
  type MediaPreviewCellProps,
  type MediaFileCellProps,
  type MediaPreviewFieldProps,
  type OfficeDocumentViewerProps,
  type TextCodeViewerProps,
  type OfficeSubtype,
  type MediaItemDoc,
  type MediaType,
} from '../admin/components/media-preview'

export {
  AdminDateDisplayProvider,
  useAdminDateDisplay,
  type AdminDateDisplayContextValue,
} from '../essentials/admin/AdminDateDisplay.provider'
export { AdminAccountDateSettings } from '../essentials/admin/AdminAccountDateSettings'
