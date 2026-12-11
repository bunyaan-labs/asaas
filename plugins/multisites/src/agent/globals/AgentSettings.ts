import type { GlobalConfig } from 'payload'
import {
  MULTISITES_AGENT_PAIRING_PANEL_PATH,
  MULTISITES_PASTE_TEXT_FIELD_PATH,
} from '../../export/admin'
import {
  decryptMultisitesSecret,
  encryptMultisitesSecret,
  isEncryptedSecret,
  isMaskedSecret,
  maskMultisitesSecret,
} from '../../security/secrets'
import type { NormalizedMultisitesOptions } from '../../utils/config'
import { defaultIsAdminUser } from '../../utils/config'

export function createAgentSettingsGlobal(options: NormalizedMultisitesOptions): GlobalConfig {
  const isAdmin = ({ req }: { req: { user?: unknown } }) =>
    (options.agent.isAdminUser ?? defaultIsAdminUser)(req.user)

  return {
    slug: 'multisites-agent-settings',
    label: {
      en: 'Multisites Agent',
      ar: 'وكيل شبكة المواقع',
    },
    admin: {
      group: {
        en: 'Network',
        ar: 'شبكة المواقع',
      },
      description: {
        en: 'Connects this site to Bunyaan Managed Cloud Hub (https://hub.bunyaan.io) or your own Self-Hosted Multisites Hub. Use Quick Pair below with a 10-minute token from the Hub (secrets and telemetry below are auto-managed). Env vars (MULTISITES_HUB_URL, MULTISITES_SITE_ID, MULTISITES_SIGNING_SECRET) override DB values when set.',
        ar: 'يربط هذا الموقع بسحابة بنيان المدارة (https://hub.bunyaan.io) أو بمركز إدارة شبكة مستضاف ذاتياً. استخدم أداة الربط السريع أدناه مع رمز مؤقت من المركز (يتم توليد المفاتيح والبيانات تلقائياً). المتغيرات البيئية لها أولوية على القيم المخزنة عند توفرها.',
      },
    },
    access: {
      read: isAdmin as any,
      update: isAdmin as any,
    },
    hooks: {
      beforeChange: [
        ({ data, originalDoc }) => {
          const next = { ...(data ?? {}) } as Record<string, unknown>
          const prev = (originalDoc ?? {}) as Record<string, unknown>

          for (const field of ['signingSecretEncrypted', 'previousSecretEncrypted'] as const) {
            const incomingVal = next[field]
            if (typeof incomingVal === 'string') {
              const trimmed = incomingVal.trim()
              if (!trimmed) {
                next[field] = ''
              } else if (isMaskedSecret(trimmed)) {
                next[field] = prev[field] ?? ''
              } else if (!isEncryptedSecret(trimmed)) {
                next[field] = encryptMultisitesSecret(trimmed)
              }
            }
          }

          return next
        },
      ],
      afterRead: [
        ({ doc, context }) => {
          if (!doc || (context as Record<string, unknown> | undefined)?.multisitesDecrypt === true) {
            return doc
          }
          const masked = { ...(doc as Record<string, unknown>) }
          for (const field of ['signingSecretEncrypted', 'previousSecretEncrypted'] as const) {
            const raw = masked[field]
            if (typeof raw === 'string' && raw.length > 0) {
              if (isEncryptedSecret(raw)) {
                try {
                  masked[field] = maskMultisitesSecret(decryptMultisitesSecret(raw))
                } catch {
                  masked[field] = '••••••••'
                }
              } else {
                masked[field] = maskMultisitesSecret(raw)
              }
            }
          }

          return masked
        },
      ],
    },
    fields: [
      {
        name: 'pairingPanel',
        type: 'ui',
        admin: {
          components: {
            Field: MULTISITES_AGENT_PAIRING_PANEL_PATH,
          },
        },
      },
      {
        name: 'paired',
        type: 'checkbox',
        label: { en: 'Paired with Hub', ar: 'مرتبط بالمركز' },
        defaultValue: false,
        admin: {
          readOnly: true,
          description: {
            en: 'Auto-managed pairing state — checked automatically after completing Quick Pair with Hub.',
            ar: 'حالة الارتباط — يتم تفعيلها تلقائياً عند إتمام الربط السريع مع المركز.',
          },
        },
      },
      {
        name: 'hubUrl',
        type: 'text',
        label: { en: 'Hub URL', ar: 'رابط مركز الشبكة' },
        admin: {
          placeholder: 'https://hub.bunyaan.io or https://hub.youragency.com',
          description: {
            en: 'Origin URL of your Multisites Hub — either https://hub.bunyaan.io (Managed Cloud Hub, Realtime included) or your Self-Hosted Hub URL (auto-filled during Quick Pair).',
            ar: 'رابط مركز إدارة الشبكة — إما https://hub.bunyaan.io (السحابة المدارة مع الإشعارات الفورية) أو رابط مركزك المستضاف ذاتياً (يُملأ تلقائياً عند الربط السريع).',
          },
          components: {
            Field: {
              path: MULTISITES_PASTE_TEXT_FIELD_PATH,
              clientProps: { transformPasted: 'url' },
            },
          },
        },
      },
      {
        name: 'siteId',
        type: 'text',
        label: { en: 'Site ID', ar: 'معرف الموقع' },
        admin: {
          placeholder: 'my-spoke-site',
          description: {
            en: 'Unique lowercase identifier matching this site in the Hub. Copy from Hub → Managed Sites → Site ID (auto-filled during Quick Pair).',
            ar: 'المعرّف الفريد لهذا الموقع في المركز. انسخه من المركز ← المواقع المدارة ← معرف الموقع (يُملأ تلقائياً عند الربط السريع).',
          },
          components: {
            Field: {
              path: MULTISITES_PASTE_TEXT_FIELD_PATH,
              clientProps: { transformPasted: 'siteId' },
            },
          },
        },
      },
      {
        type: 'collapsible',
        label: {
          en: 'Security Credentials (Auto-Generated)',
          ar: 'بيانات الأمان (مولدة تلقائياً)',
        },
        admin: {
          initCollapsed: true,
          description: {
            en: 'Managed automatically during Quick Pair and key rotation. Only edit manually for air-gapped environments without token pairing.',
            ar: 'تُدار تلقائياً أثناء الربط السريع وتدوير المفاتيح. لا حاجة لتعديلها يدوياً إلا عند الربط اليدوي الكامل.',
          },
        },
        fields: [
          {
            name: 'signingSecretEncrypted',
            type: 'text',
            label: { en: 'Signing Secret (Encrypted)', ar: 'مفتاح التوقيع (مشفر)' },
            admin: {
              placeholder: 'Auto-generated by Quick Pair (or paste ms_sec_... manually)',
              description: {
                en: 'Shared HMAC-SHA256 secret automatically exchanged and AES-256-GCM encrypted during Quick Pair (always displayed masked). Only paste manually if pairing without a token.',
                ar: 'مفتاح التوقيع المشترك (HMAC) يُولَّد ويُشفَّر تلقائياً عند الربط السريع ويعرض مخفياً. يُلصق يدوياً فقط إذا لم تستخدم رمز الربط.',
              },
              components: {
                Field: {
                  path: MULTISITES_PASTE_TEXT_FIELD_PATH,
                  clientProps: { transformPasted: 'trim' },
                },
              },
            },
          },
          {
            name: 'previousSecretEncrypted',
            type: 'text',
            label: {
              en: 'Previous Secret (Key Rotation Grace)',
              ar: 'المفتاح السابق (فترة السماح)',
            },
            admin: {
              readOnly: true,
              description: {
                en: 'Auto-populated during zero-downtime key rotation (`rotateSigningKey`) so in-flight requests from the Hub remain valid during transition.',
                ar: 'يُحفظ تلقائياً عند تدوير مفتاح التوقيع لضمان استمرار قبول الطلبات أثناء التبديل دون انقطاع.',
              },
            },
          },
        ],
      },
      {
        type: 'collapsible',
        label: {
          en: 'Connection Status & Telemetry (Auto-Populated — Read Only)',
          ar: 'حالة الاتصال والقياسات (تُحدّث تلقائياً — للقراءة فقط)',
        },
        admin: {
          initCollapsed: true,
          description: {
            en: 'Updated automatically whenever heartbeats run or a Hub Super Admin signs in via SSO.',
            ar: 'يتم تحديث هذه الحقول تلقائياً عند إرسال نبضات الاتصال أو تسجيل دخول المشرف العام.',
          },
        },
        fields: [
          {
            name: 'lastHeartbeatAt',
            type: 'date',
            label: { en: 'Last Heartbeat Sent', ar: 'آخر نبضة اتصال' },
            admin: {
              readOnly: true,
              description: {
                en: 'Timestamp of the most recent health/summary heartbeat pushed to the Hub (auto-updated by multisites:heartbeat or Test Heartbeat).',
                ar: 'تاريخ ووقت آخر نبضة اتصال تم إرسالها إلى المركز تلقائياً.',
              },
            },
          },
          {
            name: 'lastHeartbeatStatus',
            type: 'text',
            label: { en: 'Last Heartbeat Result', ar: 'نتيجة آخر نبضة' },
            admin: {
              readOnly: true,
              description: {
                en: 'Delivery result of the latest heartbeat ("ok" or the Hub/network error reported). Auto-updated.',
                ar: 'نتيجة آخر نبضة اتصال ("ok" أو سبب الخطأ إن وُجد). تتحدث تلقائياً.',
              },
            },
          },
          {
            name: 'lastSsoLoginAt',
            type: 'date',
            label: { en: 'Last Super Admin SSO Login', ar: 'آخر دخول موحد للمشرف' },
            admin: {
              readOnly: true,
              description: {
                en: 'Timestamp of the last successful one-click POST SSO login from a Hub Super Admin. Auto-updated.',
                ar: 'تاريخ آخر تسجيل دخول موحد ناجح لمشرف عام من مركز الشبكة. يتحدث تلقائياً.',
              },
            },
          },
          {
            name: 'lastSsoActorEmail',
            type: 'text',
            label: { en: 'Last SSO Super Admin Email', ar: 'بريد المشرف في آخر دخول موحد' },
            admin: {
              readOnly: true,
              description: {
                en: 'Email address of the matched local admin user from the most recent Hub SSO login. Auto-updated.',
                ar: 'البريد الإلكتروني للمشرف المحلي الذي سجل الدخول في آخر جلسة دخول موحد.',
              },
            },
          },
        ],
      },
    ],
  }
}
