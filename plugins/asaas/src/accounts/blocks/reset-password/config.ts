import { Block } from 'payload'

export const ResetPassword: Block = {
  slug: 'reset-password',
  imageURL: 'https://cloud.bunyaan.co.uk/reset-password-form.png',
  labels: {
    singular: { en: 'Reset Password Form', ar: 'نموذج تعيين كلمة المرور' },
    plural: { en: 'Reset Password Forms', ar: 'نماذج تعيين كلمة المرور' },
  },
  interfaceName: 'ResetPasswordBlockProps',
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
        locale === 'ar' ? 'تعيين كلمة المرور الجديدة' : 'Reset Your Password',
    },
  ],
}
