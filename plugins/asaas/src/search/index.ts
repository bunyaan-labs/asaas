export { SiteSearch, type SiteSearchProps } from './components/SiteSearch'
export { performSearchAction, type PerformSearchParams } from './actions/performSearch.action'
export { extractTitleForLocale } from './utils/extractTitleForLocale'
export {
  extractTagList,
  extractTagsText,
  scoreSearchResult,
  sortSearchResultsByPriority,
} from './utils/prioritizeSearchResults'
export {
  backfillSearchTags,
  ensureSearchTagsBackfilled,
  type BackfillSearchTagsOptions,
} from './utils/backfillSearchTags'
export {
  collectionHasField,
  getSearchableCollections,
} from './utils/getSearchableCollections'
export { SearchResultsBlock, type SearchResultsBlockProps } from './blocks/search-results/Component'
export { SearchResultsView, hasValidMedia, type SearchResultsViewProps } from './components/SearchResultsView'
export {
  SearchResultCard,
  SearchCardSkeleton,
  HighlightText,
  getSnippet,
  toSafeString,
  type SearchResultCardProps,
} from './components/SearchResultCard'
export { SearchResults as SearchResultsBlockConfig } from './blocks/search-results/config'
export { searchEndpoint } from './endpoints/searchEndpoint'
export { beforeSyncWithSearch } from './beforeSync'
export { searchFields } from './fieldOverrides'
export { asaasBeforeSyncWithSearch } from './asaas-beforeSync'
export { asaasSearchFields } from './asaas-fieldOverrides'
