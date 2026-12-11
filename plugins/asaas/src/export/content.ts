/**
 * Asaas Content Subsystem
 *
 * Exported via @bunyaan/asaas/content or @bunyaan/asaas/export/content
 */

// ── Globals & Config ────────────────────────────────────────────────────────
export {
  Header,
  buildHeaderGlobal,
  headerFields,
  isGlobalConfig,
  type HeaderGlobalOptions,
  type HeaderGlobalOption,
} from '../content/globals/header/config'
export {
  Footer,
  buildFooterGlobal,
  footerFields,
  type FooterGlobalOptions,
  type FooterGlobalOption,
} from '../content/globals/footer/config'
export {
  revalidateHeader,
  createRevalidateGlobalHook,
} from '../content/globals/header/hooks/revalidateHeader'
export { revalidateFooter } from '../content/globals/footer/hooks/revalidateFooter'

// ── Components ──────────────────────────────────────────────────────────────
export { AsaasHeader, Header as DefaultHeader } from '../content/globals/header/Header'
export { AsaasFooter, Footer as DefaultFooter } from '../content/globals/footer/Footer'
export { HeaderClient } from '../content/globals/header/HeaderClient'
export { FooterClient } from '../content/globals/footer/FooterClient'
export { HeaderNav } from '../content/globals/header/nav'
export { CurrencyMenu } from '../content/globals/header/nav/CurrencyMenu'
export { LanguageMenu } from '../content/globals/header/nav/LanguageMenu'
export { HeaderSearch, type HeaderSearchProps } from '../content/globals/header/HeaderSearch'
export { ThemeSwitcher, DefaultThemeSwitcher } from '../content/globals/header/ThemeSwitcher'
export {
  SinglePost,
  SinglePostBlockConfig,
} from '../content/blocks/single-post/config'
export {
  SinglePostBlock,
  type SinglePostBlockProps,
} from '../content/blocks/single-post/Component'
export { NewsletterUnsubscribe } from '../content/blocks/newsletter-unsubscribe/config'
export {
  NewsletterUnsubscribeBlock,
  type NewsletterUnsubscribeBlockProps,
} from '../content/blocks/newsletter-unsubscribe/Component'

// ── Data Helpers (for Custom Headers & Footers) ─────────────────────────────
export {
  getHeaderData,
  type AsaasHeaderData,
  type GetHeaderDataOptions,
} from '../content/helpers/getHeaderData'
export {
  getFooterData,
  type AsaasFooterData,
  type GetFooterDataOptions,
} from '../content/helpers/getFooterData'

// ── Collections ─────────────────────────────────────────────────────────────
export { Pages, pagesFields } from '../content/collections/pages'
export { PageTemplates, pageTemplatesFields } from '../content/collections/page-templates'
export { Posts, postsFields } from '../content/collections/posts'
export { FAQs, fAQsFields, fAQsFields as faqFields } from '../content/collections/faq'
export { Contacts, contactsFields } from '../content/collections/contacts'

// ── Media Collections ───────────────────────────────────────────────────────
export { PageMedia } from '../content/collections/pageMedia'
export { PostMedia } from '../content/collections/postMedia'
export { IconMedia } from '../content/collections/iconMedia'
export { ReviewMedia, ReviewMedia as ReviewsMedia } from '../content/collections/reviewsMedia'
export { RichTextMedia, RichTextMedia as RichtextMedia } from '../content/collections/richtextMedia'

// ── Rich Text Editor & Lexical Helpers ─────────────────────────────────────
export {
  buildLexicalEditor,
  defaultLexical,
  DEFAULT_DISABLED_LEXICAL_UPLOAD_COLLECTIONS,
  DEFAULT_LEXICAL_BLOCKS,
  DEFAULT_LEXICAL_INLINE_BLOCKS,
  resolveLexicalBlocks,
  resolveLexicalInlineBlocks,
  type RichTextEditorOptions,
} from '@/payload-config/plugins/defaultLexical'
export {
  registerRichTextBlockConverter,
  registerRichTextBlockConverters,
  customRichTextConverters,
} from '../content/blocks/richtext/converters'
export { RichTextRenderer } from '../content/blocks/richtext/RichTextRenderer'

// ── Source Page Templates Resolution ────────────────────────────────────────
export {
  resolveSourcePage,
  type ResolveSourcePageOptions,
} from '../content/services/resolveSourcePage.service'
