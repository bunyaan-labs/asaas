import type { Field } from 'payload'
import type { ResolvedAIOptions } from '../../plugin/options'

/**
 * Group field injected into the users collection to store per-user AI preferences.
 */
export function userAIPreferencesField(_options: ResolvedAIOptions): Field {
  return {
    type: 'group',
    name: 'aiPreferences',
    label: { en: 'AI Preferences', ar: 'تفضيلات الذكاء الاصطناعي' },
    fields: [
      {
        name: 'defaultApprovalMode',
        type: 'select',
        options: [
          { label: 'Ask me every time', value: 'ask' },
          { label: 'Prefer draft', value: 'prefer_draft' },
          { label: 'Prefer live', value: 'prefer_live' },
        ],
        defaultValue: 'prefer_draft',
      },
      {
        name: 'timezone',
        type: 'text',
      },
      {
        name: 'language',
        type: 'select',
        options: [
          { label: 'Auto (browser)', value: 'auto' },
          { label: 'English', value: 'en' },
          { label: 'Arabic', value: 'ar' },
        ],
        defaultValue: 'auto',
      },
      {
        name: 'voiceReplies',
        type: 'checkbox',
        defaultValue: false,
      },
    ],
  }
}
