import type { GlobalConfig } from 'payload'
import type { ResolvedAIOptions } from '../plugin/options'
import { afterReadSecretsHook, beforeChangeSecretsHook } from '../providers/secrets.service'

export function AISettings(options: ResolvedAIOptions): GlobalConfig {
  const isAdmin = options.isAdmin
  return {
    slug: 'ai-settings',
    admin: {
      group: options.admin.group,
    },
    access: {
      read: ({ req }) => Boolean(req.user && isAdmin(req.user)),
      update: ({ req }) => Boolean(req.user && isAdmin(req.user)),
    },
    hooks: {
      beforeChange: [beforeChangeSecretsHook],
      afterRead: [afterReadSecretsHook],
    },
    fields: [
      // ─── Providers ───────────────────────────────────────────────────────────
      {
        name: 'providers',
        type: 'array',
        label: 'AI Providers',
        admin: {
          description:
            'Connect one or more AI services. You can add multiple providers and choose which one handles each task in the Slots section below.',
        },
        fields: [
          {
            name: 'providerKey',
            type: 'text',
            label: 'Provider ID',
            required: true,
            admin: {
              description:
                'A short unique name you choose, e.g. "deepseek" or "my-openai". You will type this exact value in the Slots section to tell the AI which provider to use.',
            },
          },
          {
            name: 'adapter',
            type: 'select',
            label: 'Provider Type',
            admin: {
              description: 'Select the AI company or service this provider connects to.',
            },
            options: [
              { label: 'OpenAI (GPT-4o, o1, Whisper…)', value: 'openai' },
              { label: 'Anthropic (Claude)', value: 'anthropic' },
              { label: 'Google Gemini', value: 'google' },
              { label: 'Groq (fast inference, Llama, Whisper)', value: 'groq' },
              { label: 'DeepSeek', value: 'deepseek' },
              { label: 'OpenRouter (access many models via one key)', value: 'openrouter' },
              { label: 'Ollama (local models on your machine)', value: 'ollama' },
              { label: 'OpenAI-Compatible (any custom endpoint)', value: 'openai-compatible' },
            ],
          },
          {
            name: 'label',
            type: 'text',
            label: 'Display Name',
            admin: {
              description: 'A friendly name shown in the admin UI, e.g. "DeepSeek Production".',
            },
          },
          {
            name: 'apiKey',
            type: 'text',
            label: 'API Key',
            admin: {
              description:
                "Your secret API key from the provider's dashboard. It is encrypted before being stored and never shown in full again.",
            },
          },
          {
            name: 'baseUrl',
            type: 'text',
            label: 'Base URL (optional)',
            admin: {
              description:
                "Leave empty to use the provider's default endpoint. Set this only if you are routing through a proxy or gateway (e.g. LiteLLM, OpenRouter, or a self-hosted endpoint). Example: https://openrouter.ai/api/v1",
            },
          },
          {
            name: 'organization',
            type: 'text',
            label: 'Organization ID (optional)',
            admin: {
              description:
                'Only needed for OpenAI if your API key belongs to multiple organisations. Leave empty otherwise.',
            },
          },
          {
            name: 'enabled',
            type: 'checkbox',
            label: 'Enabled',
            defaultValue: true,
            admin: {
              description: 'Uncheck to temporarily disable this provider without deleting it.',
            },
          },
          {
            name: 'testConnection',
            type: 'ui',
            admin: {
              components: {
                Field: '@bunyaan/payload-ai/admin/components/ProviderTestButton#ProviderTestButton',
              },
            },
          },
        ],
      },

      // ─── Model Slots ─────────────────────────────────────────────────────────
      {
        name: 'slots',
        type: 'group',
        label: 'Model Slots',
        admin: {
          description:
            'Each slot assigns a specific AI model to a specific job. At minimum, set the Chat slot — that is the model the Copilot uses to understand your requests and propose changes. For each slot, enter the Provider ID you set above and the model name exactly as the provider spells it.',
        },
        fields: [
          {
            name: 'chat',
            type: 'group',
            label: '💬 Chat — Main Copilot model',
            admin: {
              description:
                'The model that powers the AI Copilot panel. It reads your messages, searches your data, and creates change proposals. Must support tool calling. Recommended: deepseek-chat, gpt-4o, claude-sonnet-4-5, gemini-2.5-pro.',
            },
            fields: [
              {
                name: 'providerId',
                type: 'text',
                label: 'Provider ID',
                admin: {
                  description:
                    'Must match exactly the Provider ID you entered above, e.g. "deepseek".',
                },
              },
              {
                name: 'modelId',
                type: 'text',
                label: 'Model Name',
                admin: {
                  description: 'The exact model identifier, e.g. "deepseek-chat" or "gpt-4o".',
                },
              },
            ],
          },
          {
            name: 'fast',
            type: 'group',
            label: '⚡ Fast — Quick background tasks',
            admin: {
              description:
                'Used for lightweight background tasks: generating conversation titles, summarising long chats, and classifying quick replies. A cheaper, faster model is ideal. If left empty, falls back to the Chat model.',
            },
            fields: [
              {
                name: 'providerId',
                type: 'text',
                label: 'Provider ID',
                admin: { description: 'Provider ID for the fast model, e.g. "deepseek".' },
              },
              {
                name: 'modelId',
                type: 'text',
                label: 'Model Name',
                admin: { description: 'e.g. "deepseek-chat", "gpt-4o-mini", "gemini-2.5-flash".' },
              },
            ],
          },
          {
            name: 'embedding',
            type: 'group',
            label: '🔍 Embedding — Semantic knowledge search (optional)',
            admin: {
              description:
                'Enables semantic (meaning-based) search in the knowledge base. If not set, the system uses keyword search instead, which works well for most cases. Only OpenAI and Google support this slot.',
            },
            fields: [
              {
                name: 'providerId',
                type: 'text',
                label: 'Provider ID',
                admin: { description: 'e.g. "openai".' },
              },
              {
                name: 'modelId',
                type: 'text',
                label: 'Model Name',
                admin: { description: 'e.g. "text-embedding-3-small".' },
              },
            ],
          },
          {
            name: 'stt',
            type: 'group',
            label: '🎙️ STT — Voice to text (optional)',
            admin: {
              description:
                'Speech-to-Text: converts voice notes into text so you can talk to the Copilot instead of typing. Supported by OpenAI (Whisper) and Groq. Leave empty to disable voice input.',
            },
            fields: [
              {
                name: 'providerId',
                type: 'text',
                label: 'Provider ID',
                admin: { description: 'e.g. "openai" or "groq".' },
              },
              {
                name: 'modelId',
                type: 'text',
                label: 'Model Name',
                admin: {
                  description: 'e.g. "whisper-1" (OpenAI) or "whisper-large-v3-turbo" (Groq).',
                },
              },
            ],
          },
          {
            name: 'tts',
            type: 'group',
            label: '🔊 TTS — Text to voice (optional)',
            admin: {
              description:
                'Text-to-Speech: the AI reads its replies aloud. Only supported by OpenAI. Leave empty to disable voice replies.',
            },
            fields: [
              {
                name: 'providerId',
                type: 'text',
                label: 'Provider ID',
                admin: { description: 'e.g. "openai".' },
              },
              {
                name: 'modelId',
                type: 'text',
                label: 'Model Name',
                admin: { description: 'e.g. "gpt-4o-mini-tts".' },
              },
            ],
          },
        ],
      },

      // ─── Data Access ─────────────────────────────────────────────────────────
      {
        name: 'dataAccess',
        type: 'array',
        label: 'Data Access Overrides (optional)',
        admin: {
          description:
            'Fine-tune which collections the AI can see or modify at runtime. The developer sets the ceiling in code; here you can only lower it, never raise it. Leave empty to use the defaults set by your developer.',
        },
        fields: [
          {
            name: 'slug',
            type: 'text',
            label: 'Collection Slug',
            admin: {
              description: 'The internal name of the collection, e.g. "products" or "posts".',
            },
          },
          {
            name: 'access',
            type: 'select',
            label: 'Access Level',
            admin: {
              description:
                'None = AI cannot see this collection. Read = AI can search and read but not change. Propose = AI can suggest changes (you still approve every one).',
            },
            options: [
              { label: 'None — AI cannot see this collection', value: 'none' },
              { label: 'Read — AI can search and read only', value: 'read' },
              { label: 'Read + Propose — AI can suggest changes', value: 'propose' },
            ],
          },
          {
            name: 'excludeFields',
            type: 'array',
            label: 'Hidden Fields',
            admin: {
              description:
                'Field names the AI should never see in this collection, e.g. "costPrice" or "supplierNotes".',
            },
            fields: [{ name: 'field', type: 'text', label: 'Field name' }],
          },
        ],
      },

      // ─── Budget ───────────────────────────────────────────────────────────────
      {
        name: 'budget',
        type: 'group',
        label: 'Spending Limits (optional)',
        admin: {
          description:
            'Set monthly token limits to prevent unexpected API costs. Leave at 0 for no limit. One token is roughly ¾ of a word.',
        },
        fields: [
          {
            name: 'monthlyTokenLimit',
            type: 'number',
            label: 'Monthly Token Limit (whole workspace)',
            admin: {
              description:
                'Maximum tokens the AI can use per month across all users. 0 = unlimited.',
            },
          },
          {
            name: 'perUserMonthlyTokenLimit',
            type: 'number',
            label: 'Per-User Monthly Token Limit',
            admin: { description: 'Maximum tokens per individual user per month. 0 = unlimited.' },
          },
        ],
      },

      // ─── Voice ────────────────────────────────────────────────────────────────
      {
        name: 'voice',
        type: 'group',
        label: 'Voice Settings',
        admin: {
          description:
            'Controls voice input (microphone) and voice output (spoken replies). Requires an STT or TTS model slot to be configured above.',
        },
        fields: [
          {
            name: 'enabled',
            type: 'checkbox',
            label: 'Enable voice features',
            defaultValue: true,
          },
          {
            name: 'maxSeconds',
            type: 'number',
            label: 'Max voice note length (seconds)',
            defaultValue: 120,
            admin: {
              description:
                'Voice notes longer than this will be rejected. Default: 120 seconds (2 minutes).',
            },
          },
          {
            name: 'maxBytes',
            type: 'number',
            label: 'Max voice note file size (bytes)',
            defaultValue: 10485760,
            admin: { description: 'Maximum audio file size. Default: 10485760 = 10 MB.' },
          },
          {
            name: 'retainAudio',
            type: 'checkbox',
            label: 'Store audio recordings',
            defaultValue: false,
            admin: {
              description:
                'If checked, voice recordings are saved in the database. Off by default for privacy.',
            },
          },
        ],
      },

      // ─── Trust & Safety ───────────────────────────────────────────────────────
      {
        name: 'trust',
        type: 'group',
        label: 'Trust & Safety',
        admin: {
          description:
            'Controls how cautiously the AI handles change proposals. The defaults are sensible for most setups — only adjust these if you understand the implications.',
        },
        fields: [
          {
            name: 'proposalTtlMinutes',
            type: 'number',
            label: 'Proposal expiry (minutes)',
            admin: {
              description:
                'How long a pending proposal stays open before it expires automatically. Default: 30 minutes.',
            },
          },
          {
            name: 'bulkThreshold',
            type: 'number',
            label: 'Bulk change threshold (number of items)',
            admin: {
              description:
                'Proposals affecting more than this many items are flagged as High Risk. Default: 10.',
            },
          },
          {
            name: 'priceChangeThresholdPercent',
            type: 'number',
            label: 'Price change risk threshold (%)',
            admin: {
              description:
                'Price changes above this percentage are flagged as High Risk. Default: 25%.',
            },
          },
          {
            name: 'highRiskRequiresCode',
            type: 'checkbox',
            label: 'Require a confirmation code for high-risk changes',
            admin: {
              description:
                'When checked, High Risk proposals show a 6-digit code in the admin panel that must be typed before approving. Prevents accidental approvals.',
            },
          },
          {
            name: 'externalChannelMaxRisk',
            type: 'select',
            label: 'Max risk approvable via WhatsApp / Telegram',
            defaultValue: 'medium',
            admin: {
              description:
                'Proposals above this risk level must be approved in the admin panel, not from a phone.',
            },
            options: [
              { label: 'Low only', value: 'low' },
              { label: 'Low and Medium (recommended default)', value: 'medium' },
              { label: 'High (not recommended)', value: 'high' },
            ],
          },
          {
            name: 'undoWindowDays',
            type: 'number',
            label: 'Undo window (days)',
            admin: {
              description:
                'How many days after applying a change you can undo it from the AI Review Queue. Default: 7 days.',
            },
          },
          {
            name: 'maxToolSteps',
            type: 'number',
            label: 'Max tool steps per conversation turn',
            admin: {
              description:
                'Limits how many tool calls the AI can make in one reply. Prevents runaway loops. Default: 8.',
            },
          },
        ],
      },

      // ─── General ─────────────────────────────────────────────────────────────
      {
        name: 'defaultTimezone',
        type: 'text',
        label: 'Default Timezone',
        defaultValue: 'UTC',
        admin: {
          description:
            'IANA timezone name used when scheduling changes, e.g. "Europe/London", "America/New_York", "Asia/Riyadh". Each admin user can override this in their own profile.',
        },
      },
    ],
  }
}
