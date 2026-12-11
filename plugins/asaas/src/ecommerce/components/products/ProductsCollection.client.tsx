'use client'

import { useState, useMemo, useTransition } from 'react'
import { PaginatedCollection } from '@/ui'
import { ProductCard, type ProductCardData } from '@/ecommerce/components/ProductCard'
import { Popover, PopoverContent, PopoverTrigger } from '@/ui'
import { Checkbox } from '@/ui'
import { useRouter, useSearchParams as useSearchParamsIcon, usePathname } from 'next/navigation'
import { SearchBar, MyFavouritesFilter as MyFavouritesFilterIcon, type FilterOption } from '@/ui'
import {
  Select,
  SelectContent as SelectContentIcon,
  SelectItem as SelectItemIcon,
  SelectTrigger as SelectTriggerIcon,
  SelectValue,
} from '@/ui'
import { Button } from '@/ui'
import { Badge } from '@/ui'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { useOptionalCurrency } from '@/essentials/providers/Currency.provider'
import { SELLABLE_PRODUCT_WHERE } from '@/ecommerce/utils/sellable'
import { cn } from '@/core'
import {
  SlidersHorizontal as SlidersHorizontalIcon,
  X as XIcon,
  RotateCcw,
  Package as PackageIcon,
  PackageOpen,
  Check as CheckIcon,
  ArrowUpDown,
  Box as BoxIcon,
  ChevronDown as ChevronDownIcon,
} from 'lucide-react'

export interface ProductsCollectionFilters {
  categories: FilterOption[]
  isAuthenticated: boolean
  favouriteIds: string[]
}

export default function ProductsCollectionClient({
  categories,
  isAuthenticated,
  favouriteIds,
}: ProductsCollectionFilters) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParamsIcon()
  const { t, dir } = useLocale()
  const [, startTransition] = useTransition()
  const [categoryOpen, setCategoryOpen] = useState(false)

  const isRtl = dir === 'rtl'

  // Query parameter states
  const searchQuery = searchParams.get('q') || ''
  const sort = searchParams.get('sort') || '-createdAt'
  const inStock = searchParams.get('instock') === '1'
  const favouritesActive = searchParams.get('favourites') === '1' && isAuthenticated

  // Parse multi-select category IDs from URL
  const rawCategory = searchParams.get('category') || ''
  const selectedCategoryIds = useMemo(() => {
    if (!rawCategory || rawCategory === 'all') return []
    return rawCategory
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s && s !== 'all')
  }, [rawCategory])

  // Check if any filter is active
  const hasActiveFilters = Boolean(
    searchQuery || selectedCategoryIds.length > 0 || inStock || favouritesActive,
  )

  // Helper to update URL search params with page reset
  const updateParam = (key: string, value: string | null, defaultValue?: string) => {
    const params = new URLSearchParams(searchParams.toString())
    if (value && value !== defaultValue) {
      params.set(key, value)
    } else {
      params.delete(key)
    }
    // Always reset to page 1 on filter change
    params.delete('page')

    const qs = params.toString()
    startTransition(() => {
      router.replace(`${pathname}${qs ? `?${qs}` : ''}`, { scroll: false })
    })
  }

  const toggleCategory = (catId: string) => {
    const isSelected = selectedCategoryIds.includes(catId)
    const next = isSelected
      ? selectedCategoryIds.filter((id) => id !== catId)
      : [...selectedCategoryIds, catId]
    updateParam('category', next.length > 0 ? next.join(',') : null)
  }

  const clearCategories = () => {
    updateParam('category', null)
  }

  const clearAllFilters = () => {
    startTransition(() => {
      router.replace(pathname, { scroll: false })
    })
  }

  // Build Payload CMS where query
  const andClauses: Record<string, unknown>[] = [SELLABLE_PRODUCT_WHERE]

  if (favouritesActive && favouriteIds.length > 0) {
    andClauses.push({ id: { in: favouriteIds } })
  } else if (favouritesActive && favouriteIds.length === 0) {
    andClauses.push({ id: { equals: '__no_favourites__' } })
  }

  if (searchQuery.trim()) {
    andClauses.push({ title: { like: searchQuery.trim() } })
  }
  if (selectedCategoryIds.length === 1) {
    andClauses.push({ categories: { equals: selectedCategoryIds[0] } })
  } else if (selectedCategoryIds.length > 1) {
    andClauses.push({ categories: { in: selectedCategoryIds } })
  }
  if (inStock) {
    andClauses.push({ or: [{ inventory: { greater_than: 0 } }, { inventory: { equals: -1 } }] })
  }

  const whereQuery = andClauses.length > 0 ? { and: andClauses } : undefined

  const currencyCtx = useOptionalCurrency()
  const activeCurrency = currencyCtx?.currency || 'USD'
  const priceSortKey = `priceIn${activeCurrency}`

  // Sort options
  const sortOptions: { id: string; label: string }[] = useMemo(
    () => [
      { id: '-createdAt', label: (t as any)('products.newestFirst') ?? 'Newest First' },
      { id: 'createdAt', label: (t as any)('products.oldestFirst') ?? 'Oldest First' },
      { id: 'title', label: (t as any)('products.titleAZ') ?? 'Title (A-Z)' },
      { id: '-title', label: (t as any)('products.titleZA') ?? 'Title (Z-A)' },
      { id: priceSortKey, label: (t as any)('products.priceLowHigh') ?? 'Price: Low to High' },
      {
        id: `-${priceSortKey}`,
        label: (t as any)('products.priceHighLow') ?? 'Price: High to Low',
      },
    ],
    [priceSortKey, t],
  )

  // Map generic price sort to the active currency
  const normalizedSort = useMemo(() => {
    if (sort.startsWith('-priceIn')) return `-${priceSortKey}`
    if (sort.startsWith('priceIn')) return priceSortKey
    return sort
  }, [sort, priceSortKey])

  return (
    <div className="space-y-8" dir={dir}>
      {/* ── Page Header ────────────────────────────────────────────── */}
      <div className="container">
        <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between pt-8">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
              {(t as any)('products.title') ?? 'Products'}
            </h1>
          </div>
          <p className="max-w-md text-sm text-muted-foreground">
            {isRtl
              ? 'تصفح مجموعتنا الواسعة من المنتجات المميزة واستمتع بتجربة تسوق فريدة'
              : 'Browse our curated collection of premium products and discover great deals.'}
          </p>
        </div>
      </div>

      {/* ── Filter & Search Control Panel ───────────────────────────── */}
      <div className="container">
        <div className="rounded-2xl border border-border/80 bg-card p-4 sm:p-5 shadow-sm space-y-4">
          {/* Main Controls Row */}
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            {/* Search Input */}
            <div className="flex-1 min-w-[240px]">
              <SearchBar
                placeholder={(t as any)('products.searchPlaceholder') ?? 'Search products...'}
                className="w-full"
              />
            </div>

            {/* Controls Right Group */}
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Category Multi-Select Dropdown */}
              {categories.length > 0 && (
                <Popover open={categoryOpen} onOpenChange={setCategoryOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      role="combobox"
                      aria-expanded={categoryOpen}
                      className={cn(
                        'h-10 min-w-[160px] sm:w-[190px] justify-between bg-background font-normal text-sm px-3',
                        selectedCategoryIds.length > 0 &&
                          'border-primary/50 text-foreground font-medium',
                      )}
                    >
                      <div className="flex items-center gap-2 truncate">
                        <BoxIcon className="size-4 text-muted-foreground shrink-0" />
                        <span className="truncate">
                          {selectedCategoryIds.length === 0
                            ? ((t as any)('products.allCategories') ?? 'All Categories')
                            : selectedCategoryIds.length === 1
                              ? categories.find(
                                  (c) => String(c.id) === String(selectedCategoryIds[0]),
                                )?.title || '1 category'
                              : `${selectedCategoryIds.length} ${(t as any)('products.selected') ?? 'selected'}`}
                        </span>
                      </div>
                      {selectedCategoryIds.length > 0 ? (
                        <Badge
                          variant="secondary"
                          className="ms-1.5 h-5 px-1.5 text-[10px] font-semibold bg-primary/10 text-primary rounded-full shrink-0"
                        >
                          {selectedCategoryIds.length}
                        </Badge>
                      ) : (
                        <ChevronDownIcon className="size-4 opacity-50 shrink-0 ms-1" />
                      )}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent
                    className="w-[230px] p-2 space-y-1"
                    align={isRtl ? 'end' : 'start'}
                  >
                    {/* Clear all categories option */}
                    <button
                      type="button"
                      onClick={clearCategories}
                      className={cn(
                        'flex w-full items-center justify-between px-2.5 py-1.5 text-xs rounded-md font-medium transition-colors hover:bg-muted text-start',
                        selectedCategoryIds.length === 0
                          ? 'text-primary font-semibold'
                          : 'text-muted-foreground',
                      )}
                    >
                      <span>{(t as any)('products.allCategories') ?? 'All Categories'}</span>
                      {selectedCategoryIds.length === 0 && (
                        <CheckIcon className="size-3.5 text-primary" />
                      )}
                    </button>

                    <div className="h-px bg-border/60 my-1" />

                    {/* Category Checkboxes */}
                    <div className="max-h-[220px] overflow-y-auto space-y-0.5">
                      {categories.map((cat) => {
                        const isSelected = selectedCategoryIds.includes(String(cat.id))
                        return (
                          <label
                            key={cat.id}
                            className="flex items-center gap-2.5 px-2.5 py-1.5 text-xs rounded-md cursor-pointer hover:bg-muted/80 transition-colors select-none"
                          >
                            <Checkbox
                              checked={isSelected}
                              onCheckedChange={() => toggleCategory(String(cat.id))}
                            />
                            <span
                              className={cn(
                                'truncate',
                                isSelected
                                  ? 'font-medium text-foreground'
                                  : 'text-muted-foreground',
                              )}
                            >
                              {cat.title}
                            </span>
                          </label>
                        )
                      })}
                    </div>

                    {selectedCategoryIds.length > 0 && (
                      <>
                        <div className="h-px bg-border/60 my-1" />
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={clearCategories}
                          className="w-full h-7 text-xs text-muted-foreground hover:text-foreground justify-center"
                        >
                          {(t as any)('products.clearSelection') ?? 'Clear selection'}
                        </Button>
                      </>
                    )}
                  </PopoverContent>
                </Popover>
              )}

              {/* Availability Filter */}
              <Select
                value={inStock ? '1' : 'all'}
                onValueChange={(val) => updateParam('instock', val === '1' ? '1' : null)}
              >
                <SelectTriggerIcon className="h-10 min-w-[140px] sm:w-[150px] bg-background">
                  <PackageIcon className="size-4 text-muted-foreground mr-1.5 shrink-0" />
                  <SelectValue
                    placeholder={(t as any)('products.availability') ?? 'Availability'}
                  />
                </SelectTriggerIcon>
                <SelectContentIcon align={isRtl ? 'end' : 'start'}>
                  <SelectItemIcon value="all">
                    {(t as any)('products.allProducts') ?? 'All Products'}
                  </SelectItemIcon>
                  <SelectItemIcon value="1">
                    {(t as any)('products.inStockOnly') ?? 'In Stock Only'}
                  </SelectItemIcon>
                </SelectContentIcon>
              </Select>

              {/* Favourites / Wishlist Toggle */}
              <MyFavouritesFilterIcon enabled={isAuthenticated} className="h-10 px-3.5" />

              {/* Sort Dropdown */}
              <div className="ms-auto lg:ms-0">
                <Select
                  value={
                    sort.startsWith('priceIn') || sort.startsWith('-priceIn')
                      ? normalizedSort
                      : sort
                  }
                  onValueChange={(val) => updateParam('sort', val, '-createdAt')}
                >
                  <SelectTriggerIcon className="h-10 min-w-[160px] sm:w-[180px] bg-background">
                    <ArrowUpDown className="size-4 text-muted-foreground mr-1.5 shrink-0" />
                    <SelectValue placeholder={(t as any)('products.sortBy') ?? 'Sort by'} />
                  </SelectTriggerIcon>
                  <SelectContentIcon align={isRtl ? 'start' : 'end'}>
                    {sortOptions.map((opt) => (
                      <SelectItemIcon key={opt.id} value={opt.id}>
                        {opt.label}
                      </SelectItemIcon>
                    ))}
                  </SelectContentIcon>
                </Select>
              </div>
            </div>
          </div>

          {/* Active Filters Badges & Clear All */}
          {hasActiveFilters && (
            <div className="flex flex-wrap items-center gap-2 border-t border-border/60 pt-3 text-xs">
              <span className="font-semibold text-muted-foreground flex items-center gap-1">
                <SlidersHorizontalIcon className="size-3.5" />
                {(t as any)('products.filters') ?? 'Active Filters'}:
              </span>

              {/* Search query chip */}
              {searchQuery && (
                <Badge
                  variant="secondary"
                  className="flex items-center gap-1 py-1 px-2.5 rounded-full font-medium"
                >
                  <span>&ldquo;{searchQuery}&rdquo;</span>
                  <button
                    type="button"
                    onClick={() => updateParam('q', null)}
                    className="hover:opacity-70 focus:outline-none"
                    aria-label="Remove search filter"
                  >
                    <XIcon className="size-3" />
                  </button>
                </Badge>
              )}

              {/* Category pills (Multi-Select) */}
              {selectedCategoryIds.map((id) => {
                const cat = categories.find((c) => String(c.id) === String(id))
                if (!cat) return null
                return (
                  <Badge
                    key={cat.id}
                    variant="secondary"
                    className="flex items-center gap-1 py-1 px-2.5 rounded-full font-medium"
                  >
                    <span>{cat.title}</span>
                    <button
                      type="button"
                      onClick={() => toggleCategory(String(cat.id))}
                      className="hover:opacity-70 focus:outline-none"
                      aria-label={`Remove ${cat.title} filter`}
                    >
                      <XIcon className="size-3" />
                    </button>
                  </Badge>
                )
              })}

              {/* In stock chip */}
              {inStock && (
                <Badge
                  variant="secondary"
                  className="flex items-center gap-1 py-1 px-2.5 rounded-full font-medium text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20"
                >
                  <CheckIcon className="size-3" />
                  <span>{(t as any)('products.inStockOnly') ?? 'In Stock'}</span>
                  <button
                    type="button"
                    onClick={() => updateParam('instock', null)}
                    className="hover:opacity-70 focus:outline-none"
                    aria-label="Remove in-stock filter"
                  >
                    <XIcon className="size-3" />
                  </button>
                </Badge>
              )}

              {/* Wishlist chip */}
              {favouritesActive && (
                <Badge
                  variant="secondary"
                  className="flex items-center gap-1 py-1 px-2.5 rounded-full font-medium text-primary bg-primary/10 border-primary/20"
                >
                  <span>{(t as any)('products.myWishlist') ?? 'My Wishlist'}</span>
                  <button
                    type="button"
                    onClick={() => updateParam('favourites', null)}
                    className="hover:opacity-70 focus:outline-none"
                    aria-label="Remove wishlist filter"
                  >
                    <XIcon className="size-3" />
                  </button>
                </Badge>
              )}

              {/* Clear all action button */}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={clearAllFilters}
                className="h-7 text-xs text-destructive hover:text-destructive hover:bg-destructive/10 px-2 py-0 ms-auto font-medium"
              >
                <RotateCcw className="size-3 mr-1" />
                {(t as any)('products.clearFilters') ?? 'Clear all'}
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* ── Paginated Product Grid & Controls ───────────────────────── */}
      <PaginatedCollection<ProductCardData>
        className="container"
        itemsClassName="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
        collection="products"
        limit={12}
        sort={normalizedSort}
        where={whereQuery}
        depth={2}
        syncUrl={true}
        mode="page"
        showPageRange={true}
        showControls={true}
        maxVisiblePages={5}
        skeletonCount={12}
        renderItem={(product: any, index: number) => (
          <ProductCard key={product.slug || String(product.id || index)} product={product} />
        )}
        renderEmpty={() => (
          <div className="flex min-h-[380px] flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-muted/20 p-8 text-center col-span-full">
            <div className="flex size-16 items-center justify-center rounded-full bg-muted text-muted-foreground mb-4">
              <PackageOpen className="size-8 opacity-60" aria-hidden />
            </div>
            <h3 className="text-lg font-bold text-foreground mb-1">
              {favouritesActive
                ? ((t as any)('products.noWishlist') ?? 'No wishlisted products found.')
                : ((t as any)('products.noResults') ?? 'No products found')}
            </h3>
            <p className="max-w-sm text-sm text-muted-foreground mb-6">
              {favouritesActive
                ? 'Save your favorite products while browsing to find them easily here.'
                : 'Try adjusting your search query, selecting another category, or clearing active filters.'}
            </p>
            {hasActiveFilters && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={clearAllFilters}
                className="inline-flex items-center gap-1.5"
              >
                <RotateCcw className="size-3.5" />
                {(t as any)('products.clearFilters') ?? 'Reset all filters'}
              </Button>
            )}
          </div>
        )}
      />
    </div>
  )
}
