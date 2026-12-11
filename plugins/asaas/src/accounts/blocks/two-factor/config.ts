import type { Block, Field } from 'payload'
import { editableImageField } from '@bunyaan/payload-frontend-editor'
import { twoFactorBlockLocales } from './config.locales'

export const TwoFactor: Block = {
  slug: 'two-factor',
  imageURL: 'https://cloud.bunyaan.co.uk/two-factor-verification-form.png',
  labels: {
    singular: twoFactorBlockLocales.singular,
    plural: twoFactorBlockLocales.plural,
  },
  interfaceName: 'TwoFactorBlockProps',
  admin: {
    group: 'Auth & Accounts',
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      localized: true,
      label: twoFactorBlockLocales.labelTitle,
      defaultValue: ({ locale }: any) =>
        locale === 'ar' ? 'المصادقة الثنائية' : 'Two-Factor Authentication',
    },
    {
      name: 'subtitle',
      type: 'textarea',
      localized: true,
      label: twoFactorBlockLocales.labelSubtitle,
      defaultValue: ({ locale }: any) =>
        locale === 'ar'
          ? 'تحقق من تسجيل دخولك عبر تطبيق المصادقة أو رمز استرداد احتياطي.'
          : 'Verify your sign-in using an authenticator app or a recovery backup code.',
    },
    {
      name: 'verifyButtonLabel',
      type: 'text',
      localized: true,
      label: twoFactorBlockLocales.labelVerifyButton,
      defaultValue: ({ locale }: any) =>
        locale === 'ar' ? 'تحقق وتابع' : 'Verify & Continue',
    },
    {
      name: 'variant',
      type: 'select',
      label: twoFactorBlockLocales.labelVariant,
      defaultValue: 'centered',
      options: [
        { label: twoFactorBlockLocales.optionCentered, value: 'centered' },
        { label: twoFactorBlockLocales.optionSplit, value: 'split' },
      ],
    },
    editableImageField({
      relationTo: 'page-media',
      overrides: {
        name: 'backgroundImage',
        label: twoFactorBlockLocales.labelBackgroundImage,
        admin: {
          condition: (_: any, siblingData: any) => siblingData?.variant === 'split',
        },
      },
    }) as Field,
  ],
}
