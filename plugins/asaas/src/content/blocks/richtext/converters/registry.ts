/**
 * Global registry of custom frontend JSX converters for Lexical blocks and inline blocks.
 *
 * Developers can register custom converters for their custom Lexical rich text blocks,
 * which will be automatically included by `RichTextRenderer` and `jsxConverter`.
 */
export const customRichTextConverters: {
  blocks: Record<string, any>
  inlineBlocks: Record<string, any>
} = {
  blocks: {},
  inlineBlocks: {},
}

/**
 * Register a custom JSX converter for a custom Rich Text block.
 *
 * @param slug The block slug (e.g. `'myAuthorBio'`, `'callout'`)
 * @param converter The JSX converter function or component
 * @param isInline Whether this is an inline block converter (default: false)
 */
export function registerRichTextBlockConverter(
  slug: string,
  converter: any,
  isInline = false,
): void {
  if (isInline) {
    customRichTextConverters.inlineBlocks[slug] = converter
  } else {
    customRichTextConverters.blocks[slug] = converter
  }
}

/**
 * Register multiple custom Rich Text block converters at once.
 */
export function registerRichTextBlockConverters(options: {
  blocks?: Record<string, any>
  inlineBlocks?: Record<string, any>
}): void {
  if (options.blocks) {
    Object.assign(customRichTextConverters.blocks, options.blocks)
  }
  if (options.inlineBlocks) {
    Object.assign(customRichTextConverters.inlineBlocks, options.inlineBlocks)
  }
}
