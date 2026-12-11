import type { Block } from 'payload'

/**
 * File Attachment Block
 *
 * Allows admins to attach downloadable files with a custom title.
 * Renders as a styled download link with file icon and metadata.
 */
export const fileAttachmentBlock: Block = {
  slug: 'fileAttachment',
  labels: {
    singular: { en: 'File Attachment', ar: 'ملف مرفق' },
    plural: { en: 'File Attachments', ar: 'ملفات مرفقة' },
  },
  fields: [
    {
      name: 'file',
      type: 'upload',
      relationTo: 'richtext-media',
      required: true,
      label: { en: 'File', ar: 'الملف' },
    },
    {
      name: 'title',
      type: 'text',
      required: true,
      label: { en: 'Display Title', ar: 'عنوان العرض' },
      admin: {
        description: {
          en: 'The text that will be displayed as the download link',
          ar: 'النص الذي سيظهر كرابط التحميل',
        },
      },
    },
    {
      name: 'description',
      type: 'text',
      label: { en: 'Description (Optional)', ar: 'الوصف (اختياري)' },
      admin: {
        description: {
          en: 'Optional description shown below the title',
          ar: 'وصف اختياري يظهر أسفل العنوان',
        },
      },
    },
    {
      name: 'style',
      type: 'select',
      label: { en: 'Display Style', ar: 'نمط العرض' },
      defaultValue: 'card',
      options: [
        { label: { en: 'Card', ar: 'بطاقة' }, value: 'card' },
        { label: { en: 'Inline Link', ar: 'رابط مضمن' }, value: 'inline' },
        { label: { en: 'Button', ar: 'زر' }, value: 'button' },
      ],
    },
    {
      name: 'showFileSize',
      type: 'checkbox',
      label: { en: 'Show File Size', ar: 'إظهار حجم الملف' },
      defaultValue: true,
    },
    {
      name: 'showFileType',
      type: 'checkbox',
      label: { en: 'Show File Type', ar: 'إظهار نوع الملف' },
      defaultValue: true,
    },
  ],
}
