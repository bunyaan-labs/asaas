// ── 1. Components ────────────────────────────────────────────────────────────
export {
  AsaasButton,
  type AsaasButtonProps,
  type ButtonVariantName,
  type ButtonVariantStyle,
} from '../ui/components/AsaasButton'
export {
  AsaasField,
  AsaasFieldLabel,
  AsaasFieldDescription,
  AsaasFieldError,
  AsaasFieldGroup,
  AsaasFieldLegend,
  AsaasFieldSeparator,
  AsaasFieldSet,
  AsaasFieldContent,
  AsaasFieldTitle,
} from '../ui/components/AsaasField'
export { AsaasIcon, type AsaasIconProps } from '../ui/components/AsaasIcon'
export { AsaasInput } from '../ui/components/AsaasInput'
export { AsaasModal } from '../ui/components/AsaasModal'
export {
  AsaasSelect,
  AsaasSelectContent,
  AsaasSelectGroup,
  AsaasSelectItem,
  AsaasSelectLabel,
  AsaasSelectScrollDownButton,
  AsaasSelectScrollUpButton,
  AsaasSelectSeparator,
  AsaasSelectTrigger,
  AsaasSelectValue,
} from '../ui/components/AsaasSelect'
export { AsaasTitle } from '../ui/components/AsaasTitle'
export { Card, type CardPostData } from '../ui/components/Card'
export { CMSLink } from '../ui/components/Link'
export { Logo } from '../ui/components/Logo'
export { MultilineText } from '../ui/components/MultilineText'
export { RichTextRenderer } from '../content/blocks/richtext/RichTextRenderer'
export {
  LanguageSwitcher,
  type LanguageSwitcherProps,
} from '../ui/components/LanguageSwitcher'
export { LanguageMenu } from '../content/globals/header/nav/LanguageMenu'
export { CurrencyMenu } from '../content/globals/header/nav/CurrencyMenu'
export { ThemeSwitcher, DefaultThemeSwitcher } from '../content/globals/header/ThemeSwitcher'
export { HeaderCartButton } from '../ecommerce/components/cart/HeaderCartButton'
export {
  HeaderNotificationBell,
  type HeaderNotificationBellProps,
} from '../accounts/components/account/HeaderNotificationBell'
export { Price, type PriceProps } from '../ui/components/Price/Price'
export { CountryFlag, type CountryFlagProps } from '../ui/components/CountryFlag'

// ── 2. Filters & Pagination ──────────────────────────────────────────────────
export {
  SearchBar,
  ActiveSearchIndicator,
  type SearchBarProps,
} from '../ui/components/filters/SearchBar'
export {
  CategoryFilter,
  type CategoryFilterProps,
  type CategoryOption,
} from '../ui/components/filters/CategoryFilter'
export { MyFavouritesFilter } from '../ui/components/filters/MyFavouritesFilter'
export {
  SelectFilter,
  type SelectFilterProps,
  type FilterOption,
} from '../ui/components/filters/SelectFilter'
export {
  PaginationControls,
  PaginationControls as Pagination,
  type PaginationControlsProps,
} from '../ui/components/pagination/PaginationControls'
export {
  PaginatedCollection,
  type PaginatedCollectionProps,
} from '../ui/components/pagination/PaginatedCollection'
export {
  PaginationPageRange,
  type PaginationPageRangeProps,
} from '../ui/components/pagination/PaginationPageRange'
export {
  PaginationSkeleton,
  type PaginationSkeletonProps,
} from '../ui/components/pagination/PaginationSkeleton'
export { usePagination } from '../ui/components/pagination/usePagination'
export { fetchPaginated, type FetchPaginatedParams } from '../ui/components/pagination/action'
export {
  buildCollectionWhereQuery,
  type BuildCollectionWhereQueryOptions,
} from './pagination/buildWhereQuery'
export type {
  PaginationConfig,
  PaginatedResult,
  UsePaginationReturn,
  PageRangeRenderProps,
  PaginationControlsRenderProps,
} from '../ui/components/pagination/types'

// ── 3. Media ─────────────────────────────────────────────────────────────────
export { ImageMedia } from '../ui/components/media/ImageMedia'
export { MediaRenderer, type MediaRendererProps } from '../ui/components/media/MediaRenderer'
export { MediaUploader } from '../ui/components/media/MediaUploader'
export type { MediaProps, MediaType } from '../ui/components/media/types'

// ── 4. Primitives (Shadcn UI) ────────────────────────────────────────────────
export * from '../ui/ui/accordion'
export * from '../ui/ui/alert-dialog'
export * from '../ui/ui/alert'
export * from '../ui/ui/aspect-ratio'
export * from '../ui/ui/avatar'
export * from '../ui/ui/badge'
export * from '../ui/ui/breadcrumb'
export * from '../ui/ui/button'
export * from '../ui/ui/calendar'
export * from '../ui/ui/card'
export * from '../ui/ui/carousel'
export * from '../ui/ui/chart'
export * from '../ui/ui/checkbox'
export * from '../ui/ui/collapsible'
export * from '../ui/ui/command'
export * from '../ui/ui/context-menu'
export * from '../ui/ui/dialog'
export * from '../ui/ui/drawer'
export * from '../ui/ui/dropdown-menu'
export * from '../ui/ui/field'
export * from '../ui/ui/hover-card'
export * from '../ui/ui/input-group'
export * from '../ui/ui/input-otp'
export * from '../ui/ui/input'
export * from '../ui/ui/label'
export * from '../ui/ui/menubar'
export * from '../ui/ui/navigation-menu'
export * from '../ui/ui/pagination'
export * from '../ui/ui/popover'
export * from '../ui/ui/progress'
export * from '../ui/ui/radio-group'
export * from '../ui/ui/resizable'
export * from '../ui/ui/scroll-area'
export * from '../ui/ui/select'
export * from '../ui/ui/separator'
export * from '../ui/ui/sheet'
export * from '../ui/ui/sidebar'
export * from '../ui/ui/skeleton'
export * from '../ui/ui/slider'
export * from '../ui/ui/sonner'
export * from '../ui/ui/switch'
export * from '../ui/ui/table'
export * from '../ui/ui/tabs'
export * from '../ui/ui/textarea'
export * from '../ui/ui/toggle-group'
export * from '../ui/ui/toggle'
export * from '../ui/ui/tooltip'

// ── 5. Hooks & Providers ─────────────────────────────────────────────────────
export { useLocale, useTranslation, LocaleProvider, LocaleContext } from '../ui/hooks/useLocale'
export {
  CurrencyProvider,
  useCurrency,
  useOptionalCurrency,
  type CurrencyContextType,
  type ClientPriceResult,
  type ClientResolvePriceOptions,
} from '../essentials/providers/Currency.provider'
export { useClickableCard } from '../ui/hooks/useClickableCard'
export { useDebounce } from '../ui/hooks/useDebounce'
export { useMobile, useIsMobile } from '../ui/hooks/useMobile'
export { useFullPathname } from '../ui/hooks/useFullPathname'
export { usePasswordStrength } from '../ui/hooks/usePasswordStrength'
export { useSearch } from '../ui/hooks/useSearch'
export { SiteSearch, type SiteSearchProps } from '../search/components/SiteSearch'
export { HeaderSearch, type HeaderSearchProps } from '../content/globals/header/HeaderSearch'
export { performSearchAction, type PerformSearchParams } from '../search/actions/performSearch.action'
export { SearchResultsView, type SearchResultsViewProps } from '../search/components/SearchResultsView'
export { SearchResultCard, type SearchResultCardProps } from '../search/components/SearchResultCard'

// ── 6. Theme & Modes ─────────────────────────────────────────────────────────
export { ThemeToggle, type ThemeToggleProps } from '../theme/ThemeToggle'
export { ThemeSelector } from '../theme/ThemeSelector'
export { ThemeProvider, useTheme } from '../theme/providers/Theme.provider'
export { HeaderThemeProvider, useHeaderTheme } from '../theme/providers/HeaderTheme.provider'
export { InitTheme } from '../theme/InitTheme'

// ── 7. Site Settings & Dynamic Route Hooks ───────────────────────────────────
export {
  useAppSettings,
  useOptionalAppSettings,
} from '../essentials/providers/AppSettings.provider'
export { usePageUrl, usePageUrls, useOptionalPageUrls, type PageUrls } from '../core/hooks/usePageUrls'
