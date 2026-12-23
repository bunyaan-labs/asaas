import type { Block, TextFieldSingleValidation } from 'payload'
import {
  AlignFeature,
  BlockquoteFeature,
  BlocksFeature,
  BoldFeature,
  ChecklistFeature,
  FixedToolbarFeature,
  HeadingFeature,
  HorizontalRuleFeature,
  IndentFeature,
  InlineCodeFeature,
  InlineToolbarFeature,
  ItalicFeature,
  LinkFeature,
  OrderedListFeature,
  ParagraphFeature,
  StrikethroughFeature,
  UnderlineFeature,
  UnorderedListFeature,
  UploadFeature,
  lexicalEditor,
  type LinkFields,
  type UploadFeatureProps,
} from '@payloadcms/richtext-lexical'
import { calloutBlock } from '@/content/blocks/richtext/callout/config'
import { rowImageTextBlock } from '@/content/blocks/richtext/row-image-text/config'
import { extraDetailsBlock } from '@/content/blocks/richtext/extra-details/config'
import { strippedTableBlock } from '@/content/blocks/richtext/stripped-table/config'
import { youtubeVideoBlock } from '@/content/blocks/richtext/youtube/config'
import { BannerBlock } from '@/content/blocks/richtext/banner/config'
import { CodeBlock } from '@/content/blocks/richtext/code/config'
import { fileAttachmentBlock } from '@/content/blocks/richtext/file-attachment/config'
import { embedBlock } from '@/content/blocks/richtext/embed/config'
import { quoteAttributionBlock } from '@/content/blocks/richtext/quote-attribution/config'
import { statsBlock } from '@/content/blocks/richtext/stats/config'

/**
 * Built-in default blocks available in the Asaas Rich Text Editor.
 */
export const DEFAULT_LEXICAL_BLOCKS: (Block | Record<string, any>)[] = [
  calloutBlock,
  rowImageTextBlock,
  strippedTableBlock,
  youtubeVideoBlock,
  BannerBlock,
  CodeBlock,
  fileAttachmentBlock,
  embedBlock,
  quoteAttributionBlock,
  statsBlock,
]

// Re-export individual richtext blocks for customization
export {
  calloutBlock,
  rowImageTextBlock,
  strippedTableBlock,
  youtubeVideoBlock,
  BannerBlock,
  CodeBlock,
  fileAttachmentBlock,
  embedBlock,
  quoteAttributionBlock,
  statsBlock,
}

/**
 * Built-in default inline blocks available in the Asaas Rich Text Editor.
 */
export const DEFAULT_LEXICAL_INLINE_BLOCKS: (Block | Record<string, any>)[] = [extraDetailsBlock]

/**
 * Internal/utility upload collections excluded from the Rich Text Upload drawer by default
 * so editorial media collections (such as `richtext-media`, `post-media`, `page-media`,
 * `product-media`, and host `uploadCollections`) remain easy to pick.
 */
export const DEFAULT_DISABLED_LEXICAL_UPLOAD_COLLECTIONS: string[] = [
  'profile-media',
  'contact-media',
  'badge-media',
  'review-media',
]

export interface RichTextEditorOptions {
  /**
   * Complete block list override or transform callback for the Rich Text Editor.
   * - Pass an array to define the exact block list: `[myCustomBlock, calloutBlock]`
   * - Pass a function to transform the default blocks: `(defaults) => defaults.filter(...)`
   */
  blocks?:
    | (Block | Record<string, any>)[]
    | ((defaultBlocks: (Block | Record<string, any>)[]) => (Block | Record<string, any>)[])
  /**
   * Convenience shorthand to append additional custom blocks to the Rich Text Editor.
   */
  extraBlocks?: (Block | Record<string, any>)[]
  /**
   * Slugs of built-in Rich Text blocks to remove/exclude (e.g. `['code', 'youtubeVideo']`).
   */
  removeBlocks?: string[]
  /**
   * Complete inline blocks list override or transform callback.
   */
  inlineBlocks?:
    | (Block | Record<string, any>)[]
    | ((defaultInlineBlocks: (Block | Record<string, any>)[]) => (Block | Record<string, any>)[])
  /**
   * Convenience shorthand to append additional custom inline blocks.
   */
  extraInlineBlocks?: (Block | Record<string, any>)[]
  /**
   * Slugs of built-in inline blocks to remove/exclude (e.g. `['extraDetails']`).
   */
  removeInlineBlocks?: string[]
  /**
   * Custom heading sizes to enable. Defaults to `['h1', 'h2', 'h3', 'h4']`.
   */
  headingSizes?: ('h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6')[]
  /**
   * Image & file upload feature configuration for inserting media directly into rich text.
   * Pass `false` to disable uploads, or pass `UploadFeature` props (e.g. `enabledCollections`).
   */
  uploads?: false | UploadFeatureProps
  /**
   * Collection slugs enabled for internal document links (defaults to `['pages']`).
   */
  linkCollections?: string[]
  /**
   * Enables extended article formatting tools (lists, checklist, blockquote, align, indent,
   * strikethrough, inline code, horizontal rule, inline floating toolbar). Defaults to `true`.
   */
  extendedFeatures?: boolean
  /**
   * Additional or overriding Lexical editor features.
   */
  features?: any[] | ((defaultFeatures: any[]) => any[])
}

/**
 * Resolves the final blocks list for the Rich Text Editor, supporting
 * block removal, custom additions, and transform callbacks.
 */
export function resolveLexicalBlocks(
  defaultBlocks: (Block | Record<string, any>)[],
  options?: Pick<RichTextEditorOptions, 'blocks' | 'extraBlocks' | 'removeBlocks'>,
): (Block | Record<string, any>)[] {
  let resolved = [...defaultBlocks]

  // 1. Remove blocks by slug
  if (options?.removeBlocks && options.removeBlocks.length > 0) {
    const toRemove = new Set(options.removeBlocks)
    resolved = resolved.filter((b) => !toRemove.has((b as any).slug))
  }

  // 2. Apply blocks override or transform
  if (options?.blocks) {
    if (typeof options.blocks === 'function') {
      resolved = options.blocks(resolved)
    } else if (Array.isArray(options.blocks)) {
      resolved = [...options.blocks]
    }
  }

  // 3. Append extraBlocks
  if (options?.extraBlocks && options.extraBlocks.length > 0) {
    const existingSlugs = new Set(resolved.map((b: any) => b.slug))
    for (const extra of options.extraBlocks) {
      if (!existingSlugs.has((extra as any).slug)) {
        resolved.push(extra)
        existingSlugs.add((extra as any).slug)
      }
    }
  }

  return resolved
}

/**
 * Resolves the final inline blocks list for the Rich Text Editor.
 */
export function resolveLexicalInlineBlocks(
  defaultInlineBlocks: (Block | Record<string, any>)[],
  options?: Pick<
    RichTextEditorOptions,
    'inlineBlocks' | 'extraInlineBlocks' | 'removeInlineBlocks'
  >,
): (Block | Record<string, any>)[] {
  let resolved = [...defaultInlineBlocks]

  if (options?.removeInlineBlocks && options.removeInlineBlocks.length > 0) {
    const toRemove = new Set(options.removeInlineBlocks)
    resolved = resolved.filter((b) => !toRemove.has((b as any).slug))
  }

  if (options?.inlineBlocks) {
    if (typeof options.inlineBlocks === 'function') {
      resolved = options.inlineBlocks(resolved)
    } else if (Array.isArray(options.inlineBlocks)) {
      resolved = [...options.inlineBlocks]
    }
  }

  if (options?.extraInlineBlocks && options.extraInlineBlocks.length > 0) {
    const existingSlugs = new Set(resolved.map((b: any) => b.slug))
    for (const extra of options.extraInlineBlocks) {
      if (!existingSlugs.has((extra as any).slug)) {
        resolved.push(extra)
        existingSlugs.add((extra as any).slug)
      }
    }
  }

  return resolved
}

/**
 * Factory function to build an extensible Payload Lexical rich text editor.
 * Allows developers to add custom blocks, remove built-in blocks, configure inline blocks,
 * and adjust features directly via plugin options.
 */
export function buildLexicalEditor(options: RichTextEditorOptions = {}): any {
  const resolvedBlocks = resolveLexicalBlocks(DEFAULT_LEXICAL_BLOCKS, options)
  const resolvedInlineBlocks = resolveLexicalInlineBlocks(DEFAULT_LEXICAL_INLINE_BLOCKS, options)
  const includeExtended = options.extendedFeatures !== false

  const uploadFeature =
    options.uploads === false
      ? []
      : [
          UploadFeature(
            typeof options.uploads === 'object' && options.uploads !== null
              ? options.uploads.enabledCollections
                ? options.uploads
                : ({
                    disabledCollections: DEFAULT_DISABLED_LEXICAL_UPLOAD_COLLECTIONS,
                    ...options.uploads,
                  } as any)
              : ({
                  disabledCollections: DEFAULT_DISABLED_LEXICAL_UPLOAD_COLLECTIONS,
                  collections: {
                    'richtext-media': {
                      fields: [
                        {
                          name: 'caption',
                          type: 'text',
                          label: 'Caption',
                        },
                      ],
                    },
                  },
                } as any),
          ),
        ]

  const extendedFeatures = includeExtended
    ? [
        StrikethroughFeature(),
        InlineCodeFeature(),
        AlignFeature(),
        IndentFeature(),
        UnorderedListFeature(),
        OrderedListFeature(),
        ChecklistFeature(),
        BlockquoteFeature(),
        HorizontalRuleFeature(),
        InlineToolbarFeature(),
      ]
    : []

  const defaultFeatures = [
    ParagraphFeature(),
    UnderlineFeature(),
    BoldFeature(),
    ItalicFeature(),
    ...extendedFeatures,
    FixedToolbarFeature({
      applyToFocusedEditor: true,
      customGroups: {
        add: {
          type: 'buttons',
        },
      },
    }),
    HeadingFeature({
      enabledHeadingSizes: options.headingSizes || ['h1', 'h2', 'h3', 'h4'],
    }),
    LinkFeature({
      enabledCollections: (options.linkCollections || ['pages']) as any,
      fields: ({ defaultFields }) => {
        const defaultFieldsWithoutUrl = defaultFields.filter((field) => {
          if ('name' in field && field.name === 'url') return false
          return true
        })

        return [
          ...defaultFieldsWithoutUrl,
          {
            name: 'url',
            type: 'text',
            admin: {
              condition: (_data, siblingData) => siblingData?.linkType !== 'internal',
            },
            label: ({ t }) => t('fields:enterURL'),
            required: true,
            validate: ((value, options) => {
              if ((options?.siblingData as LinkFields)?.linkType === 'internal') {
                return true // no validation needed, as no url should exist for internal links
              }
              return value ? true : 'URL is required'
            }) as TextFieldSingleValidation,
          },
        ]
      },
    }),
    ...uploadFeature,
    BlocksFeature({
      blocks: resolvedBlocks as any[],
      inlineBlocks: resolvedInlineBlocks as any[],
    }),
  ]

  let resolvedFeatures = defaultFeatures
  if (typeof options.features === 'function') {
    resolvedFeatures = options.features(defaultFeatures)
  } else if (Array.isArray(options.features)) {
    resolvedFeatures = [...defaultFeatures, ...options.features]
  }

  return lexicalEditor({
    features: resolvedFeatures,
  })
}

export const defaultLexical: any = buildLexicalEditor()
