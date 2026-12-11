import type { Block } from 'payload'
import { accountSecurityBlockLocales } from './config.locales'

export const AccountSecurity: Block = {
  slug: 'accountSecurity',
  imageURL: 'https://cloud.bunyaan.co.uk/account-security-and-2fa.png',
  labels: {
    singular: accountSecurityBlockLocales.singular,
    plural: accountSecurityBlockLocales.plural,
  },
  interfaceName: 'AccountSecurityBlockProps',
  admin: {
    group: 'Auth & Accounts',
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      localized: true,
      label: accountSecurityBlockLocales.labelTitle,
      defaultValue: ({ locale }: any) =>
        locale === 'ar' ? 'الأمان والمصادقة الثنائية' : 'Security & Two-Factor Auth',
    },
    {
      name: 'description',
      type: 'textarea',
      localized: true,
      label: accountSecurityBlockLocales.labelDescription,
      defaultValue: ({ locale }: any) =>
        locale === 'ar'
          ? 'إدارة المصادقة الثنائية عبر تطبيق المصادقة ورموز الاسترداد.'
          : 'Manage authenticator app two-factor authentication and backup codes.',
    },
    {
      name: 'enableButtonLabel',
      type: 'text',
      localized: true,
      label: accountSecurityBlockLocales.labelEnableButton,
      defaultValue: ({ locale }: any) =>
        locale === 'ar' ? 'تفعيل تطبيق المصادقة' : 'Enable Authenticator App',
    },
    {
      name: 'showBackToAccount',
      type: 'checkbox',
      label: accountSecurityBlockLocales.labelShowBackToAccount,
      defaultValue: true,
    },
    {
      name: 'allowBackupCodeRegeneration',
      type: 'checkbox',
      label: accountSecurityBlockLocales.labelAllowBackupCodeRegeneration,
      defaultValue: true,
    },
  ],
}
