import ProductsCollectionClient, {
  type ProductsCollectionFilters,
} from '@/ecommerce/components/products/ProductsCollection.client'

export const ProductsView = ({ filters }: { filters: ProductsCollectionFilters }) => {
  return (
    <div className="pt-10 pb-24 sm:pt-14 m-auto">
      <ProductsCollectionClient {...filters} />
    </div>
  )
}

export default ProductsView
