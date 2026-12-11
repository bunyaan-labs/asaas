import type { Block, Field } from 'payload'
import { editableImageField } from '@bunyaan/payload-frontend-editor'
import { twoFactorSetupBlockLocales } from './config.locales'

export const TwoFactorSetup: Block = {
  slug: 'two-factor-setup',
  imageURL: 'https://cloud.bunyaan.co.uk/two-factor-authenticator-setup.png',
  labels: {
    singular: twoFactorSetupBlockLocales.singular,
    plural: twoFactorSetupBlockLocales.plural,
  },
  interfaceName: 'TwoFactorSetupBlockProps',
  admin: {
    group: 'Auth & Accounts',
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      localized: true,
      label: twoFactorSetupBlockLocales.labelTitle,
      defaultValue: ({ locale }: any) =>
        locale === 'ar' ? 'إعداد تطبيق المصادقة' : 'Set Up Authenticator App',
    },
    {
      name: 'subtitle',
      type: 'textarea',
      localized: true,
      label: twoFactorSetupBlockLocales.labelSubtitle,
      defaultValue: ({ locale }: any) =>
        locale === 'ar'
          ? 'احمِ حسابك بربط تطبيق مصادقة مثل Google Authenticator أو 1Password.'
          : 'Protect your account by connecting an authenticator app such as Google Authenticator or 1Password.',
    },
    {
      name: 'continueButtonLabel',
      type: 'text',
      localized: true,
      label: twoFactorSetupBlockLocales.labelContinueButton,
      defaultValue: ({ locale }: any) => (locale === 'ar' ? 'متابعة' : 'Continue'),
    },
    {
      name: 'variant',
      type: 'select',
      label: twoFactorSetupBlockLocales.labelVariant,
      defaultValue: 'centered',
      options: [
        { label: twoFactorSetupBlockLocales.optionCentered, value: 'centered' },
        { label: twoFactorSetupBlockLocales.optionSplit, value: 'split' },
      ],
    },
    editableImageField({
      relationTo: 'page-media',
      overrides: {
        name: 'backgroundImage',
        label: twoFactorSetupBlockLocales.labelBackgroundImage,
        admin: {
          condition: (_: any, siblingData: any) => siblingData?.variant === 'split',
        },
      },
    }) as Field,
    {
      name: 'showBackupCodesWarning',
      type: 'checkbox',
      label: twoFactorSetupBlockLocales.labelShowBackupCodesWarning,
      defaultValue: true,
    },
  ],
}
