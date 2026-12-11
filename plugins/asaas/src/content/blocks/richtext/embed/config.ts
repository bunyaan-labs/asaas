import type { Block } from 'payload'

/**
 * Embed Block
 *
 * Allows embedding external content from various platforms:
 * - Video: Vimeo, Dailymotion, Loom
 * - Social: Twitter/X, Instagram, TikTok, LinkedIn
 * - Design: Figma, Canva
 * - Code: CodePen, CodeSandbox, GitHub Gist
 * - Maps: Google Maps
 * - Documents: Google Docs, Notion
 * - Audio: Spotify, SoundCloud
 * - Generic: Any oEmbed-compatible URL or iframe
 */
export const embedBlock: Block = {
  slug: 'embed',
  labels: {
    singular: { en: 'Embed', ar: 'محتوى مضمن' },
    plural: { en: 'Embeds', ar: 'محتويات مضمنة' },
  },
  fields: [
    {
      name: 'embedType',
      type: 'select',
      required: true,
      label: { en: 'Embed Type', ar: 'نوع المحتوى' },
      defaultValue: 'url',
      options: [
        { label: { en: 'URL (Auto-detect)', ar: 'رابط (اكتشاف تلقائي)' }, value: 'url' },
        { label: { en: 'Vimeo', ar: 'فيميو' }, value: 'vimeo' },
        { label: { en: 'Twitter / X', ar: 'تويتر / إكس' }, value: 'twitter' },
        { label: { en: 'Instagram', ar: 'انستغرام' }, value: 'instagram' },
        { label: { en: 'TikTok', ar: 'تيك توك' }, value: 'tiktok' },
        { label: { en: 'Figma', ar: 'فيجما' }, value: 'figma' },
        { label: { en: 'CodePen', ar: 'كود بن' }, value: 'codepen' },
        { label: { en: 'CodeSandbox', ar: 'كود ساندبوكس' }, value: 'codesandbox' },
        { label: { en: 'GitHub Gist', ar: 'جيت هب جيست' }, value: 'gist' },
        { label: { en: 'Google Maps', ar: 'خرائط جوجل' }, value: 'google-maps' },
        { label: { en: 'Spotify', ar: 'سبوتيفاي' }, value: 'spotify' },
        { label: { en: 'SoundCloud', ar: 'ساوند كلاود' }, value: 'soundcloud' },
        { label: { en: 'Loom', ar: 'لوم' }, value: 'loom' },
        { label: { en: 'Custom Iframe', ar: 'إطار مخصص' }, value: 'iframe' },
      ],
    },
    {
      name: 'url',
      type: 'text',
      required: true,
      label: { en: 'URL', ar: 'الرابط' },
      admin: {
        description: {
          en: 'Paste the full URL of the content you want to embed',
          ar: 'الصق الرابط الكامل للمحتوى الذي تريد تضمينه',
        },
        condition: (_, siblingData) =>
          siblingData?.embedType !== 'iframe' && siblingData?.embedType !== 'google-maps',
      },
    },
    {
      name: 'iframeCode',
      type: 'textarea',
      label: { en: 'Iframe Code', ar: 'كود الإطار' },
      admin: {
        description: {
          en: 'Paste the full iframe embed code',
          ar: 'الصق كود الإطار الكامل',
        },
        condition: (_, siblingData) => siblingData?.embedType === 'iframe',
      },
    },
    {
      name: 'googleMapsEmbed',
      type: 'textarea',
      label: { en: 'Google Maps Embed Code', ar: 'كود تضمين خرائط جوجل' },
      admin: {
        description: {
          en: 'Go to Google Maps > find location > click Share > click "Embed a map" > copy the iframe HTML code',
          ar: 'اذهب إلى خرائط جوجل > ابحث عن الموقع > انقر مشاركة > انقر "تضمين خريطة" > انسخ كود HTML',
        },
        condition: (_, siblingData) => siblingData?.embedType === 'google-maps',
      },
    },
    {
      name: 'caption',
      type: 'text',
      label: { en: 'Caption (Optional)', ar: 'تعليق (اختياري)' },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'aspectRatio',
          type: 'select',
          label: { en: 'Aspect Ratio', ar: 'نسبة العرض للارتفاع' },
          defaultValue: '16:9',
          options: [
            { label: '16:9 (Widescreen)', value: '16:9' },
            { label: '4:3 (Standard)', value: '4:3' },
            { label: '1:1 (Square)', value: '1:1' },
            { label: '9:16 (Vertical)', value: '9:16' },
            { label: { en: 'Auto', ar: 'تلقائي' }, value: 'auto' },
          ],
          admin: { width: '50%' },
        },
        {
          name: 'maxWidth',
          type: 'select',
          label: { en: 'Max Width', ar: 'أقصى عرض' },
          defaultValue: 'full',
          options: [
            { label: { en: 'Full Width', ar: 'عرض كامل' }, value: 'full' },
            { label: { en: 'Large (800px)', ar: 'كبير (800px)' }, value: 'large' },
            { label: { en: 'Medium (600px)', ar: 'متوسط (600px)' }, value: 'medium' },
            { label: { en: 'Small (400px)', ar: 'صغير (400px)' }, value: 'small' },
          ],
          admin: { width: '50%' },
        },
      ],
    },
    {
      name: 'alignment',
      type: 'select',
      label: { en: 'Alignment', ar: 'المحاذاة' },
      defaultValue: 'center',
      options: [
        { label: { en: 'Left', ar: 'يسار' }, value: 'left' },
        { label: { en: 'Center', ar: 'وسط' }, value: 'center' },
        { label: { en: 'Right', ar: 'يمين' }, value: 'right' },
      ],
    },
  ],
}
