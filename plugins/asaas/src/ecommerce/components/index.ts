// Shared ecommerce component public API
export { VariantAttributeSelector } from './VariantAttributeSelector'
export type {
  VariantAttributeSelectorProps,
  VariantSelectionState,
  VariantTypeData,
  VariantOptionData,
} from './VariantAttributeSelector'

export { ProductCard } from './ProductCard'
export type { ProductCardData } from './ProductCard'

export {
  INFINITE_INVENTORY,
  isInfiniteInventory,
  isInStockInventory,
  isLowStockInventory,
  getMaxPurchasableQuantity,
  computeParentInventoryFromVariants,
} from '../utils/inventory'

export * from './variants'
