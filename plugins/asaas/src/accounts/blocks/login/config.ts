import type { Block, Field } from 'payload'
import { editableImageField } from '@bunyaan/payload-frontend-editor'
import { loginLocales } from './config.locales'

export const Login: Block = {
  slug: 'login',
  imageURL: '/admin/thumbnails/login-block.png',
  labels: {
    singular: loginLocales.singularLogin,
    plural: loginLocales.pluralLogins,
  },
  interfaceName: 'LoginBlockProps',
  admin: {
    group: 'Auth & Accounts',
  },
  fields: [
    {
      name: 'title',
      localized: true,
      label: loginLocales.labelTitle,
      type: 'text',
      required: true,
      defaultValue: ({ locale }: any) =>
        locale === 'ar' ? 'تسجيل الدخول إلى حسابك' : 'Login to Your Account',
    },
    {
      name: 'description',
      localized: true,
      label: loginLocales.labelDescription,
      type: 'textarea',
      defaultValue: ({ locale }: any) =>
        locale === 'ar'
          ? 'أدخل بريدك الإلكتروني وكلمة المرور لتسجيل الدخول إلى حسابك'
          : 'Enter your email and password to log in to your account.',
    },
    editableImageField({
      relationTo: 'page-media',
      overrides: {
        name: 'backgroundImage',
        label: loginLocales.labelBackgroundImage,
      },
    }) as Field,
    {
      name: 'submitButton',
      localized: true,
      label: loginLocales.labelSubmitButton,
      type: 'text',
      defaultValue: ({ locale }: any) => (locale === 'ar' ? 'تسجيل الدخول' : 'Log In'),
    },
  ],
}
