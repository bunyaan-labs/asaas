import { Block } from 'payload'

export const ForgotPassword: Block = {
  slug: 'forgot-password',
  imageURL: 'https://cloud.bunyaan.co.uk/forget-passwaord-form.png',
  labels: {
    singular: { en: 'Forgot Password Form', ar: 'نموذج استعادة كلمة المرور' },
    plural: { en: 'Forgot Password Forms', ar: 'نماذج استعادة كلمة المرور' },
  },
  interfaceName: 'ForgotPasswordBlockProps',
  admin: {
    group: 'Auth & Accounts',
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      localized: true,
      label: { en: 'Title', ar: 'العنوان' },
      defaultValue: ({ locale }: any) =>
        locale === 'ar' ? 'استعادة كلمة المرور' : 'Forgot Password',
    },
  ],
}
