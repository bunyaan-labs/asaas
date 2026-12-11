import type { Block, Field } from 'payload'
import { editableImageField } from '@bunyaan/payload-frontend-editor'
import { searchResultsLocales } from './config.locales'

export const SearchResults: Block = {
  slug: 'searchResults',
  imageURL: 'https://cloud.bunyaan.co.uk/search-results.png',
  labels: {
    singular: searchResultsLocales.singular,
    plural: searchResultsLocales.plural,
  },
  interfaceName: 'SearchResultsBlockProps',
  admin: { group: 'Content & Layout' },
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'title',
          type: 'text',
          localized: true,
          label: searchResultsLocales.title,
        },
        {
          name: 'placeholder',
          type: 'text',
          localized: true,
          label: searchResultsLocales.placeholder,
          defaultValue: ({ locale }: any) =>
            locale === 'ar' ? 'ابحث عن أي شيء...' : 'Search for anything...',
        },
      ],
    },
    editableImageField({
      asGroup: true,
      overrides: {
        name: 'heroImage',
        label: searchResultsLocales.heroImage,
      },
    }) as Field,
    {
      name: 'searchIn',
      type: 'select',
      hasMany: true,
      defaultValue: ['posts', 'products', 'services'],
      label: searchResultsLocales.searchIn,
      options: [
        { label: searchResultsLocales.posts, value: 'posts' },
        { label: searchResultsLocales.products, value: 'products' },
        { label: searchResultsLocales.services, value: 'services' },
        { label: searchResultsLocales.pages, value: 'pages' },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'resultsPerPage',
          type: 'number',
          defaultValue: 10,
          label: searchResultsLocales.resultsPerPage,
          min: 5,
          max: 50,
          admin: { width: '50%' },
        },
        {
          name: 'showFilters',
          type: 'checkbox',
          defaultValue: true,
          label: searchResultsLocales.showFilters,
          admin: { width: '50%' },
        },
      ],
    },
    {
      name: 'emptyStateText',
      type: 'text',
      localized: true,
      label: searchResultsLocales.emptyStateText,
      defaultValue: ({ locale }: any) =>
        locale === 'ar'
          ? 'لا توجد نتائج. جرّب كلمة بحث أخرى.'
          : 'No results found. Try a different search term.',
    },
  ],
}
