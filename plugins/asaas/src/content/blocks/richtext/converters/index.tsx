import { DefaultNodeTypes } from '@payloadcms/richtext-lexical'
import { JSXConvertersFunction, LinkJSXConverter } from '@payloadcms/richtext-lexical/react'
import { internalDocToHref } from '@/content/blocks/richtext/converters/internalLink'
import { headingConverter } from '@/content/blocks/richtext/converters/HeadingConverter'
import { ExtraDetailsConverter } from '@/content/blocks/richtext/extra-details/ExtraDetailsConverter'
import { CalloutConverter } from '@/content/blocks/richtext/callout/CalloutConverter'
import { RowImageTextConverter } from '@/content/blocks/richtext/row-image-text/RowImageTextConverter'
import { StrippedTableConverter } from '@/content/blocks/richtext/stripped-table/StrippedTableConverter'
import { YoutubeVideoConverter } from '@/content/blocks/richtext/youtube/YoutubeVideo'
import { BannerConverter } from '../banner/BannerConverter'
import { CodeConverter } from '../code/CodeConverter'
import { FileAttachmentConverter } from '../file-attachment/FileAttachmentConverter'
import { EmbedConverter } from '../embed/EmbedConverter'
import { QuoteAttributionConverter } from '../quote-attribution/QuoteAttributionConverter'
import { StatsConverter } from '../stats/StatsConverter'

type NodeTypes = DefaultNodeTypes

import {
  customRichTextConverters,
  registerRichTextBlockConverter,
  registerRichTextBlockConverters,
} from './registry'

export { customRichTextConverters, registerRichTextBlockConverter, registerRichTextBlockConverters }

export const jsxConverter: JSXConvertersFunction<NodeTypes> = ({ defaultConverters }) => ({
  ...defaultConverters,
  ...LinkJSXConverter({ internalDocToHref }),
  ...headingConverter,
  blocks: {
    callout: CalloutConverter,
    rowImageText: RowImageTextConverter,
    strippedTable: StrippedTableConverter,
    youtubeVideo: YoutubeVideoConverter,
    banner: BannerConverter,
    code: CodeConverter,
    fileAttachment: FileAttachmentConverter,
    embed: EmbedConverter,
    quoteAttribution: QuoteAttributionConverter,
    stats: StatsConverter,
    ...customRichTextConverters.blocks,
  },
  inlineBlocks: {
    extraDetails: ExtraDetailsConverter,
    ...customRichTextConverters.inlineBlocks,
  },
})
