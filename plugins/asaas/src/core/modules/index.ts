/**
 * @bunyaan/asaas — Module Options Interfaces
 *
 * Granular configuration options for Content and Theme modules.
 * Allows developers to selectively enable/disable specific collections,
 * globals, blocks, and features within each module.
 *
 * @packageDocumentation
 */

import type { ThemeTemplateInput } from '../../export/theme'

// ============================================================================
// Content Module Options
// ============================================================================

/**
 * Granular configuration options for the Content module.
 *
 * The Content module provides CMS content management including pages, posts,
 * FAQs, and various page builder blocks.
 *
 * @example
 * ```ts
 * modules: {
 *   content: {
 *     collections: {
 *       pages: true,
 *       posts: false,  // Disable blog posts
 *       faqs: true,
 *     },
 *     blocks: {
 *       heroCarousel: true,
 *       heroVideo: false,  // Disable video hero
 *       faq: true,
 *     },
 *   },
 * }
 * ```
 */
export interface ContentModuleOptions {
  /**
   * Disable the entire Content module.
   * When true, all content collections and blocks are hidden.
   * @default false
   */
  disabled?: boolean

  /**
   * Enable/disable specific content collections.
   * All collections are enabled by default.
   */
  collections?: {
    /** CMS Pages collection */
    pages?: boolean
    /** Blog Posts collection */
    posts?: boolean
    /** Post Media (images for posts) */
    postMedia?: boolean
    /** FAQ entries collection */
    faqs?: boolean
    /** Contact form submissions */
    contacts?: boolean
    /** Rich text editor media */
    richtextMedia?: boolean
  }

  /**
   * Enable/disable specific page builder blocks.
   * All blocks are enabled by default.
   */
  blocks?: {
    /** Hero carousel with multiple slides */
    heroCarousel?: boolean
    /** Hero section with video background */
    heroVideo?: boolean
    /** Image with text section (side-by-side layout) */
    imageText?: boolean
    /** Call-to-action banner */
    ctaBanner?: boolean
    /** FAQ accordion block */
    faq?: boolean
    /** Grid of feature cards */
    featureCardsGrid?: boolean
    /** Logo/brand cards grid */
    logoCards?: boolean
    /** Rich text editor block */
    richText?: boolean
    /** Contact form block */
    contact?: boolean
    /** Maintenance/coming soon page */
    maintenance?: boolean
  }

  /**
   * Default admin group name for content collections.
   * @default 'Content'
   */
  adminGroup?: string
}

// ============================================================================
// Theme Module Options
// ============================================================================

/**
 * Granular configuration options for the Theme module.
 *
 * The Theme module provides dynamic theming with color palettes,
 * typography settings, and CSS variable injection.
 *
 * @example
 * ```ts
 * modules: {
 *   theme: {
 *     globals: {
 *       themeSettings: true,
 *     },
 *     templates: {
 *       corporate: {
 *         label: 'Corporate Blue',
 *         colors: {
 *           primary: '#0066cc',
 *           secondary: '#003366',
 *         },
 *       },
 *     },
 *     defaultTemplate: 'corporate',
 *     cssVariables: true,
 *   },
 * }
 * ```
 */
export interface ThemeModuleOptions {
  /**
   * Disable the entire Theme module.
   * When true, theme settings global is hidden and CSS variables are not injected.
   * @default false
   */
  disabled?: boolean

  /**
   * Enable/disable theme-related globals.
   */
  globals?: {
    /** Theme settings global (color palette picker, fonts, etc.) */
    themeSettings?: boolean
  }

  /**
   * Custom theme templates/palettes to register.
   * These appear in the admin palette picker.
   *
   * Can be an object (keyed by template ID) or an array.
   */
  templates?: Record<string, ThemeTemplateInput> | ThemeTemplateInput[]

  /**
   * Default theme template to use when none is selected.
   */
  defaultTemplate?: string

  /**
   * Enable CSS variable injection for theme colors.
   * When true, CSS custom properties (--color-primary, etc.) are injected.
   * @default true
   */
  cssVariables?: boolean

  /**
   * Enable dark mode support.
   * @default true
   */
  darkMode?: boolean

  /**
   * Google Fonts to load for the theme, or per-locale font settings mapping.
   * @example ['Poppins', 'Cairo']
   * @example { fr: 'Montserrat, sans-serif', fa: { googleFontUrl: 'https://...' } }
   */
  fonts?:
    | string[]
    | Record<string, string | import('../../theme/localeFontsRegistry').LocaleFontConfig>
}

// ============================================================================
// Module Options Type Guards
// ============================================================================

/**
 * Check if content module options is a detailed config object.
 */
export function isContentModuleOptions(
  value: boolean | ContentModuleOptions | undefined,
): value is ContentModuleOptions {
  return typeof value === 'object' && value !== null
}

/**
 * Check if theme module options is a detailed config object.
 */
export function isThemeModuleOptions(
  value: boolean | ThemeModuleOptions | undefined,
): value is ThemeModuleOptions {
  return typeof value === 'object' && value !== null
}

// ============================================================================
// Module Options Resolution
// ============================================================================

/**
 * Default Content module options.
 */
export const defaultContentModuleOptions: Required<Omit<ContentModuleOptions, 'disabled'>> = {
  collections: {
    pages: true,
    posts: true,
    postMedia: true,
    faqs: true,
    contacts: true,
    richtextMedia: true,
  },
  blocks: {
    heroCarousel: true,
    heroVideo: true,
    imageText: true,
    ctaBanner: true,
    faq: true,
    featureCardsGrid: true,
    logoCards: true,
    richText: true,
    contact: true,
    maintenance: true,
  },
  adminGroup: 'Content & Layout',
}

/**
 * Default Theme module options.
 */
export const defaultThemeModuleOptions: Required<
  Omit<ThemeModuleOptions, 'disabled' | 'templates' | 'defaultTemplate' | 'fonts'>
> = {
  globals: {
    themeSettings: true,
  },
  cssVariables: true,
  darkMode: true,
}

/**
 * Resolve Content module options with defaults.
 *
 * @param options - User-provided options (boolean or object)
 * @returns Resolved options with all defaults applied
 */
export function resolveContentModuleOptions(
  options: boolean | ContentModuleOptions | undefined,
): ContentModuleOptions & { enabled: boolean } {
  // Disabled entirely
  if (options === false) {
    return {
      disabled: true,
      enabled: false,
      collections: {},
      blocks: {},
    }
  }

  // Enabled with defaults
  if (options === true || options === undefined) {
    return {
      disabled: false,
      enabled: true,
      ...defaultContentModuleOptions,
    }
  }

  // Custom options - merge with defaults
  return {
    disabled: options.disabled ?? false,
    enabled: !(options.disabled ?? false),
    collections: {
      ...defaultContentModuleOptions.collections,
      ...options.collections,
    },
    blocks: {
      ...defaultContentModuleOptions.blocks,
      ...options.blocks,
    },
    adminGroup: options.adminGroup ?? defaultContentModuleOptions.adminGroup,
  }
}

/**
 * Resolve Theme module options with defaults.
 *
 * @param options - User-provided options (boolean or object)
 * @returns Resolved options with all defaults applied
 */
export function resolveThemeModuleOptions(
  options: boolean | ThemeModuleOptions | undefined,
): ThemeModuleOptions & { enabled: boolean } {
  // Disabled entirely
  if (options === false) {
    return {
      disabled: true,
      enabled: false,
      globals: {},
      cssVariables: false,
      darkMode: false,
    }
  }

  // Enabled with defaults
  if (options === true || options === undefined) {
    return {
      disabled: false,
      enabled: true,
      ...defaultThemeModuleOptions,
    }
  }

  // Custom options - merge with defaults
  return {
    disabled: options.disabled ?? false,
    enabled: !(options.disabled ?? false),
    globals: {
      ...defaultThemeModuleOptions.globals,
      ...options.globals,
    },
    templates: options.templates,
    defaultTemplate: options.defaultTemplate,
    cssVariables: options.cssVariables ?? defaultThemeModuleOptions.cssVariables,
    darkMode: options.darkMode ?? defaultThemeModuleOptions.darkMode,
    fonts: options.fonts,
  }
}

// ============================================================================
// Hidden Items Extraction
// ============================================================================

/**
 * Get collections to hide based on Content module options.
 */
export function getContentHiddenCollections(
  options: ContentModuleOptions & { enabled: boolean },
): string[] {
  if (!options.enabled) {
    return [
      'posts',
      'post-media',
      'postMedia',
      'faqs',
      'richtext-media',
      'richtextMedia',
      'contacts',
    ]
  }

  const hidden: string[] = []
  const { collections } = options

  if (collections?.posts === false) hidden.push('posts')
  if (collections?.postMedia === false) hidden.push('post-media', 'postMedia')
  if (collections?.faqs === false) hidden.push('faqs')
  if (collections?.contacts === false) hidden.push('contacts')
  if (collections?.richtextMedia === false) hidden.push('richtext-media', 'richtextMedia')

  return hidden
}

/**
 * Get blocks to hide based on Content module options.
 */
export function getContentHiddenBlocks(
  options: ContentModuleOptions & { enabled: boolean },
): string[] {
  if (!options.enabled) {
    return [
      'heroCarousel',
      'hero-carousel',
      'heroVideo',
      'hero-video',
      'imageText',
      'image-text',
      'ctaBanner',
      'cta-banner',
      'faq',
      'featureCardsGrid',
      'feature-cards-grid',
      'logoCards',
      'logo-cards',
      'richTextEditor',
      'richtext-block',
      'richtext',
      'contact',
      'contactBlock',
      'contact-block',
      'maintenance',
    ]
  }

  const hidden: string[] = []
  const { blocks } = options

  if (blocks?.heroCarousel === false) hidden.push('heroCarousel', 'hero-carousel')
  if (blocks?.heroVideo === false) hidden.push('heroVideo', 'hero-video')
  if (blocks?.imageText === false) hidden.push('imageText', 'image-text')
  if (blocks?.ctaBanner === false) hidden.push('ctaBanner', 'cta-banner')
  if (blocks?.faq === false) hidden.push('faq')
  if (blocks?.featureCardsGrid === false) hidden.push('featureCardsGrid', 'feature-cards-grid')
  if (blocks?.logoCards === false) hidden.push('logoCards', 'logo-cards')
  if (blocks?.richText === false) hidden.push('richTextEditor', 'richtext-block', 'richtext')
  if (blocks?.contact === false) hidden.push('contact', 'contactBlock', 'contact-block')
  if (blocks?.maintenance === false) hidden.push('maintenance')

  return hidden
}

/**
 * Get globals to hide based on Theme module options.
 */
export function getThemeHiddenGlobals(
  options: ThemeModuleOptions & { enabled: boolean },
): string[] {
  if (!options.enabled) {
    return ['theme', 'theme-settings', 'themeSettings']
  }

  const hidden: string[] = []
  const { globals } = options

  if (globals?.themeSettings === false) hidden.push('theme', 'theme-settings', 'themeSettings')

  return hidden
}
