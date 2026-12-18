export {
  type AsaasCurrency,
  asaasEcommerceCurrencies,
  CURRENCY_SYMBOLS,
  CURRENCY_DECIMALS,
} from './core'

export {
  orderEcommerceCollections,
  DEFAULT_ECOMMERCE_COLLECTION_ORDER,
} from '../ecommerce/collectionOrder'
export {
  productToPayableItem,
  type ProductPayableOptions,
} from '../ecommerce/adapters/productToPayableItem'
export {
  buildProductCarouselImages,
  getMediaKey,
  extractMediaList,
  type ProductCarouselItem,
} from '../ecommerce/utils/productGallery'
export {
  INFINITE_INVENTORY,
  isInfiniteInventory,
  isInStockInventory,
  isLowStockInventory,
  getMaxPurchasableQuantity,
  computeParentInventoryFromVariants,
} from '../ecommerce/utils/inventory'
export {
  isProductSellable,
  SELLABLE_PRODUCT_WHERE,
  withSellableProductWhere,
  type SellableProductLike,
} from '../ecommerce/utils/sellable'
export {
  VARIANTS_CHANGED_EVENT,
  VARIANT_OPTION_ORDER_FIELD,
  extractRefId,
  extractVariantTypeIds,
  extractPopulatedVariantOptions,
  buildOptionToVariantTypeMap,
  isVariantDeleted,
  isVariantMatchingProductTypes,
  sortVariantOptionsByDefinitionOrder,
  reorderVariantTypeIds,
  formatOrdinalSortLabel,
  sortVariantsByVariantTypesOrder,
  partitionVariantsByProductTypes,
  filterActiveVariantsForProduct,
  haveSameVariantTypeSet,
  collectExistingVariantCombos,
  getAvailableOptionsForVariantType,
  hasAnyAvailableVariantCombo,
  findDuplicateVariantCombo,
  formatVariantAutoTitle,
  resolveAutoVariantTitleUpdate,
  computeRemainingVariantCombinations,
  getPrimaryVariantTypePreview,
  type VariantOptionChoice,
  type VariantTypeChoiceGroup,
  type DuplicateVariantComboMatch,
  type RemainingVariantCombination,
  type RemainingVariantCombinationsResult,
  type PrimaryVariantPreviewDisplayType,
  type PrimaryVariantTypePreview,
} from '../ecommerce/utils/variantVisibility'
export {
  PrimaryVariantPreview,
  type PrimaryVariantPreviewProps,
} from '../ecommerce/components/variants/PrimaryVariantPreview'
export { OrderConfirmationClient } from '../ecommerce/blocks/order-confirmation/OrderConfirmationClient'
export { HeaderCartButton } from '../ecommerce/components/cart/HeaderCartButton'
export {
  ClearCartConfirmDialog,
  type ClearCartConfirmDialogProps,
} from '../ecommerce/components/cart/ClearCartConfirmDialog'
export { ProductShippingDetails } from '../ecommerce/components/product/ProductShippingDetails'
export { SingleProduct, SingleProductBlockConfig } from '../ecommerce/blocks/single-product/config'
export {
  SingleProductBlock,
  type SingleProductBlockProps,
} from '../ecommerce/blocks/single-product/Component'

// ── Server Actions (Client-Safe RPC Endpoints) ──────────────────────────────
export { cancelOrderAction } from '../ecommerce/actions/cancelOrder.action'
export { raiseOrderIssueAction } from '../ecommerce/actions/orderIssue.action'
export { getUserFavouritesAction } from '../ecommerce/actions/userFavourites.action'
export { getUserOrdersAction } from '../ecommerce/actions/userOrders.action'
export { submitOrderRefundAction } from '../ecommerce/actions/orderRefund.action'
export { claimGuestOrderAction } from '../ecommerce/actions/claimGuestOrder.action'
export { getDeliveryOptionsAction } from '../ecommerce/actions/getDeliveryOptions.action'

// ── Collections & Services ──────────────────────────────────────────────────
export { ShippingZones } from '../ecommerce/collections/shippingZones'
export {
  calculateDeliveryOptions,
  normalizeCountryCode,
} from '../ecommerce/services/deliveryCalculator.service'
export {
  getRateForCurrency,
  getFreeThresholdForCurrency,
  resolveDeliveryMethodPricing,
} from '../ecommerce/utils/shippingRates'

// ── Types ───────────────────────────────────────────────────────────────────
export type {
  DeliveryOption,
  DeliveryCalculationResult,
} from '../ecommerce/services/deliveryCalculator.service'
export type {
  CancelOrderResult,
  CancelOrderParams,
} from '../ecommerce/services/cancelOrder.service'
export type {
  RaiseOrderIssueResult,
  RaiseOrderIssueParams,
  OrderIssueCategory,
} from '../ecommerce/services/orderIssue.service'
export type {
  UserFavouritesResult,
  FavouriteProductItem,
  UserFavouritesParams,
} from '../ecommerce/services/userFavourites.service'
export type {
  EcommerceOrder,
  OrderProductItem,
  GetUserOrdersResult,
  GetUserOrdersParams,
} from '../ecommerce/services/userOrders.service'
export type {
  CustomerRefundResult,
  CustomerRefundRequestParams,
  ReturnedProductItem,
} from '../ecommerce/services/orderRefund.service'
export type { ClaimOrderResult } from '../ecommerce/services/claimGuestOrder.service'
export type {
  CheckoutItemInput,
  ValidatedCheckoutLineItem,
  PriceValidationResult,
  ValidateCheckoutPricingParams,
} from '../ecommerce/services/validateCheckoutPricing.service'
