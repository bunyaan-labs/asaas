import { randomBytes } from 'node:crypto'
import type { CollectionConfig } from 'payload'
import {
  MULTISITES_COPY_TEXT_FIELD_PATH,
  MULTISITES_HUB_PAIRING_PANEL_PATH,
} from '../../export/admin'
import {
  decryptMultisitesSecret,
  encryptMultisitesSecret,
  generateSigningSecret,
  isEncryptedSecret,
  isMaskedSecret,
  maskMultisitesSecret,
} from '../../security/secrets'
import { isHubSuperAdmin, type NormalizedMultisitesOptions } from '../../utils/config'

function deriveSiteSlug(name: unknown): string {
  const ascii =
    typeof name === 'string'
      ? name
          .toLowerCase()
          .trim()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '')
          .slice(0, 64)
      : ''
  if (ascii) return ascii
  return `site-${randomBytes(4).toString('hex')}`
}

export function createManagedSitesCollection(
  options: NormalizedMultisitesOptions,
): CollectionConfig {
  const adminGroup = options.hub.adminGroup ?? { en: 'Network', ar: 'شبكة المواقع' }
  const superAdminAccess = ({ req }: { req: any }) => isHubSuperAdmin(req)

  return {
    slug: 'multisites-sites',
    labels: {
      singular: { en: 'Managed Site', ar: 'موقع مُدار' },
      plural: { en: 'Managed Sites', ar: 'المواقع المدارة' },
    },
    admin: {
      group: adminGroup as any,
      useAsTitle: 'name',
      defaultColumns: ['name', 'siteId', 'environment', 'status', 'securityScore', 'lastSeenAt'],
      description: {
        en: 'Spoke websites managed by this Hub. Enter Site Name + URL and Save — Site ID and Signing Secret are auto-generated for you, and you can mint a 10-minute Quick Pair token below.',
        ar: 'المواقع التابعة المُدارة من هذا المركز. أدخل اسم الموقع والرابط ثم احفظ — يتم توليد المعرّف ومفتاح التوقيع تلقائياً، ويمكنك بعدها توليد رمز ربط سريع.',
      },
    },
    access: {
      read: superAdminAccess,
      create: superAdminAccess,
      update: superAdminAccess,
      delete: superAdminAccess,
    },
    hooks: {
      beforeValidate: [
        ({ data, operation }) => {
          const next = { ...(data ?? {}) } as Record<string, unknown>

          if (typeof next.url === 'string') {
            next.url = next.url.trim().replace(/\/+$/, '')
          }
          if (typeof next.siteId === 'string') {
            const trimmed = next.siteId.trim().toLowerCase()
            if (trimmed) {
              next.siteId = trimmed
            } else if (operation === 'create') {
              next.siteId = deriveSiteSlug(next.name)
            }
          } else if (operation === 'create') {
            next.siteId = deriveSiteSlug(next.name)
          }

          return next
        },
      ],
      beforeChange: [
        ({ data, originalDoc, operation }) => {
          const next = { ...(data ?? {}) } as Record<string, unknown>
          const prev = (originalDoc ?? {}) as Record<string, unknown>

          if (typeof next.url === 'string') {
            next.url = next.url.trim().replace(/\/+$/, '')
          }
          if (typeof next.siteId === 'string') {
            next.siteId = next.siteId.trim().toLowerCase()
          }

          if (operation === 'create' && !next.signingSecretEncrypted) {
            next.signingSecretEncrypted = generateSigningSecret()
          }

          for (const field of ['signingSecretEncrypted', 'previousSecretEncrypted'] as const) {
            const val = next[field]
            if (typeof val === 'string') {
              const trimmed = val.trim()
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
          if (masked.pairingTokenHash) {
            masked.pairingTokenHash = '••••••••'
          }
          return masked
        },
      ],
    },
    fields: [
      {
        name: 'hubPairingPanel',
        type: 'ui',
        admin: {
          components: {
            Field: MULTISITES_HUB_PAIRING_PANEL_PATH,
          },
        },
      },
      {
        name: 'name',
        type: 'text',
        required: true,
        label: { en: 'Site Name', ar: 'اسم الموقع' },
        admin: {
          placeholder: 'Acme Store (Production)',
          description: {
            en: 'Human-friendly display name shown on the Hub Dashboard, alerts, and event feeds.',
            ar: 'اسم الموقع الذي سيظهر في لوحة قيادة الشبكة والتنبيهات وسجل الأحداث.',
          },
        },
      },
      {
        name: 'siteId',
        type: 'text',
        required: true,
        unique: true,
        index: true,
        label: { en: 'Site ID', ar: 'معرف الموقع' },
        admin: {
          placeholder: 'acme-store-production',
          description: {
            en: 'Auto-generated from Site Name (or customized). Click the Copy icon and paste into the Agent Site ID (or use a Quick Pair token to set it automatically).',
            ar: 'يُشتق تلقائياً من اسم الموقع (أو يمكن تخصيصه). اضغط زر النسخ للصقه في إعدادات الوكيل أو استخدم رمز الربط السريع.',
          },
          components: {
            Field: {
              path: MULTISITES_COPY_TEXT_FIELD_PATH,
              clientProps: { autoSlugFrom: 'name' },
            },
          },
        },
      },
      {
        name: 'url',
        type: 'text',
        required: true,
        label: { en: 'Site URL', ar: 'رابط الموقع' },
        admin: {
          placeholder: 'https://store.example.com or http://localhost:3030',
          description: {
            en: 'Public origin URL of the spoke site (no trailing slash). Used for Hub health probes, SSL checks, remote actions, and Admin SSO.',
            ar: 'الرابط الأساسي للموقع التابع (دون شرطة مائلة أخيرة). يُستخدم لفحوصات الصحة وSSL والإجراءات والدخول الموحد.',
          },
          components: {
            Field: MULTISITES_COPY_TEXT_FIELD_PATH,
          },
        },
      },
      {
        name: 'thumbnailUrl',
        type: 'text',
        label: { en: 'Custom Homepage Thumbnail URL', ar: 'رابط صورة معاينة مخصصة (اختياري)' },
        admin: {
          placeholder: 'https://cdn.example.com/preview.png (optional)',
          description: {
            en: 'Optional override screenshot URL. Leave blank to automatically display a live miniature preview of the website’s current homepage in the Network Command Center.',
            ar: 'رابط صورة اختياري لمعاينة الموقع. اتركه فارغاً لعرض معاينة حية مصغرة للصفحة الرئيسية للموقع تلقائياً في مركز قيادة الشبكة.',
          },
        },
      },
      {
        name: 'environment',
        type: 'select',
        defaultValue: 'production',
        label: { en: 'Environment', ar: 'البيئة' },
        admin: {
          description: {
            en: 'Deployment tier used to filter and group sites on the Network Dashboard.',
            ar: 'بيئة التشغيل المستخدمة لتصنيف المواقع وتصفيتها في لوحة الشبكة.',
          },
        },
        options: [
          { label: { en: 'Production', ar: 'إنتاج' }, value: 'production' },
          { label: { en: 'Staging', ar: 'تجريبي' }, value: 'staging' },
          { label: { en: 'Development', ar: 'تطوير' }, value: 'development' },
        ],
      },
      {
        name: 'clientGroup',
        type: 'text',
        index: true,
        label: { en: 'Client / Group', ar: 'العميل / المجموعة' },
        admin: {
          placeholder: 'Client A',
          description: {
            en: 'Optional agency client or project group name for dashboard filtering.',
            ar: 'اسم العميل أو المجموعة لتنظيم المواقع وتصفيتها.',
          },
        },
      },
      {
        name: 'clientContactEmail',
        type: 'email',
        label: { en: 'Client Contact Email', ar: 'بريد تواصل العميل' },
        admin: {
          placeholder: 'ops@client.com',
          description: {
            en: 'Optional escalation or client contact email recorded for operator reference.',
            ar: 'بريد تواصل اختياري لصاحب الموقع أو فريق التشغيل للرجوع إليه عند الطوارئ.',
          },
        },
      },
      {
        name: 'tags',
        type: 'array',
        label: { en: 'Tags', ar: 'وسوم' },
        admin: {
          description: {
            en: 'Optional labels (e.g. ecommerce, vip, eu-west) for fleet organization.',
            ar: 'وسوم اختيارية لتصنيف الموقع (مثل متجر، مهم).',
          },
        },
        fields: [{ name: 'tag', type: 'text', required: true }],
      },
      {
        name: 'notes',
        type: 'textarea',
        label: { en: 'Super Admin Notes', ar: 'ملاحظات المشرف العام' },
        admin: {
          description: {
            en: 'Internal notes for agency operators (hosting provider, maintenance windows, DNS contacts).',
            ar: 'ملاحظات داخلية للمشرفين (معلومات الاستضافة، أوقات الصيانة، إلخ).',
          },
        },
      },
      {
        type: 'collapsible',
        label: {
          en: 'Monitoring, SSO & Permissions',
          ar: 'المراقبة والدخول الموحد والصلاحيات',
        },
        admin: {
          description: {
            en: 'Configure active polling schedule, one-click Admin SSO, permitted remote actions, and per-site alert overrides.',
            ar: 'إعدادات الفحص الدوري والدخول الموحد والصلاحيات الممنوحة على الموقع.',
          },
        },
        fields: [
          {
            name: 'ssoEnabled',
            type: 'checkbox',
            defaultValue: true,
            label: { en: 'Allow Admin SSO', ar: 'السماح بالدخول الموحد للمشرف' },
            admin: {
              description: {
                en: 'Allows Hub Super Admins to launch this spoke admin panel via single-use 30s POST SSO tickets (matches existing local admin email only).',
                ar: 'يسمح للمشرف العام بالانتقال السريع إلى لوحة تحكم هذا الموقع عبر تذكرة دخول موحد لمدة 30 ثانية.',
              },
            },
          },
          {
            name: 'pollEnabled',
            type: 'checkbox',
            defaultValue: true,
            label: { en: 'Active Polling Enabled', ar: 'تفعيل الفحص النشط' },
            admin: {
              description: {
                en: 'When enabled, the Hub periodically probes health/summary and checks TLS certificate expiry.',
                ar: 'عند التفعيل، يفحص المركز صحة الموقع وشهادة SSL بشكل دوري.',
              },
            },
          },
          {
            name: 'pollIntervalMinutes',
            type: 'number',
            defaultValue: 5,
            min: 1,
            label: { en: 'Poll Interval (Minutes)', ar: 'فترة الفحص (دقائق)' },
            admin: {
              description: {
                en: 'Interval between active health polls for this site (default 5 minutes).',
                ar: 'الفاصل الزمني بالدقائق بين فحوصات الصحة لهذا الموقع.',
              },
            },
          },
          {
            name: 'alertChannelOverrides',
            type: 'json',
            label: { en: 'Alert Channel Overrides', ar: 'تخصيص قنوات التنبيه' },
            admin: {
              description: {
                en: 'Optional JSON array overriding default alerting channels from Network Settings for this site.',
                ar: 'مصفوفة JSON اختيارية لتخصيص قنوات التنبيه لهذا الموقع بدلاً من الإعدادات الافتراضية.',
              },
            },
          },
        ],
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
            en: 'HMAC signing keys are generated & AES-256-GCM encrypted automatically when creating or pairing a site.',
            ar: 'يتم توليد وتشفير مفاتيح التوقيع تلقائياً عند إنشاء الموقع أو ربطه.',
          },
        },
        fields: [
          {
            name: 'signingSecretEncrypted',
            type: 'text',
            label: { en: 'Signing Secret (Encrypted)', ar: 'مفتاح التوقيع (مشفر)' },
            admin: {
              placeholder: 'Auto-generated on Save or Quick Pair',
              description: {
                en: 'Auto-generated on Save and replaced automatically during Quick Pair or key rotation (always masked after save). Only set manually when syncing via env vars.',
                ar: 'يُولَّد تلقائياً عند الحفظ ويُستبدل عند الربط السريع أو تدوير المفتاح (يُعرض مخفياً). لا يلزم تعديله يدوياً إلا مع متغيرات البيئة.',
              },
            },
          },
          {
            name: 'previousSecretEncrypted',
            type: 'text',
            label: { en: 'Previous Signing Secret', ar: 'مفتاح التوقيع السابق' },
            admin: {
              readOnly: true,
              description: {
                en: 'Auto-managed grace secret kept during key rotation (`rotateSigningKey`).',
                ar: 'مفتاح فترة السماح المحفوظ تلقائياً أثناء تدوير مفاتيح التوقيع.',
              },
            },
          },
          {
            name: 'secretRotatedAt',
            type: 'date',
            label: { en: 'Secret Last Rotated At', ar: 'تاريخ آخر تدوير للمفتاح' },
            admin: {
              readOnly: true,
              description: {
                en: 'Timestamp of the last interactive pairing exchange or signing key rotation.',
                ar: 'تاريخ آخر عملية ربط أو تدوير لمفتاح التوقيع.',
              },
            },
          },
          {
            name: 'pairingTokenHash',
            type: 'text',
            admin: { hidden: true },
          },
          {
            name: 'pairingTokenExpiresAt',
            type: 'date',
            admin: { hidden: true },
          },
        ],
      },
      {
        type: 'collapsible',
        label: {
          en: 'Live Status, Versions & Telemetry (Auto-Populated — Read Only)',
          ar: 'الحالة المباشرة والإصدارات والقياسات (تُحدّث تلقائياً)',
        },
        admin: {
          initCollapsed: true,
          description: {
            en: 'Updated automatically from spoke heartbeats and Hub active health polls.',
            ar: 'تُحدّث تلقائياً عبر نبضات الاتصال وفحوصات الصحة الدورية.',
          },
        },
        fields: [
          {
            name: 'status',
            type: 'select',
            defaultValue: 'pending',
            index: true,
            label: { en: 'Connection Status', ar: 'حالة الاتصال' },
            admin: {
              description: {
                en: 'Current reachability status (auto-updated from heartbeats/polls; set Paused to mute alerts).',
                ar: 'حالة الاتصال الحالية (تتحدث تلقائياً؛ يمكن اختيار Paused لإيقاف التنبيهات مؤقتاً).',
              },
            },
            options: [
              { label: 'Online', value: 'online' },
              { label: 'Degraded', value: 'degraded' },
              { label: 'Offline', value: 'offline' },
              { label: 'Maintenance', value: 'maintenance' },
              { label: 'Paused', value: 'paused' },
              { label: 'Pending Pairing', value: 'pending' },
            ],
          },
          {
            name: 'lastSeenAt',
            type: 'date',
            index: true,
            label: { en: 'Last Seen At', ar: 'آخر ظهور' },
            admin: {
              readOnly: true,
              description: {
                en: 'Timestamp of the last successful heartbeat or Hub poll response.',
                ar: 'وقت آخر نبضة اتصال أو فحص صحة ناجح.',
              },
            },
          },
          {
            name: 'lastLatencyMs',
            type: 'number',
            label: { en: 'Last Latency (ms)', ar: 'زمن الاستجابة (مللي ثانية)' },
            admin: {
              readOnly: true,
              description: {
                en: 'Round-trip HTTP probe latency measured by the Hub.',
                ar: 'زمن استجابة الطلب الأخير بالمللي ثانية.',
              },
            },
          },
          {
            name: 'consecutiveFailures',
            type: 'number',
            defaultValue: 0,
            label: { en: 'Consecutive Poll Failures', ar: 'عدد الإخفاقات المتتالية' },
            admin: {
              readOnly: true,
              description: {
                en: 'Auto-incremented on failed health checks and reset to 0 on recovery.',
                ar: 'يزداد تلقائياً عند فشل الفحص ويعود للصفر عند استعادة الاتصال.',
              },
            },
          },
          {
            name: 'sslExpiresAt',
            type: 'date',
            label: { en: 'SSL Certificate Expires At', ar: 'انتهاء شهادة SSL' },
            admin: {
              readOnly: true,
              description: {
                en: 'TLS certificate expiration date inspected by the Hub over HTTPS.',
                ar: 'تاريخ انتهاء شهادة HTTPS كما رصدها المركز.',
              },
            },
          },
          {
            name: 'sslDaysRemaining',
            type: 'number',
            label: { en: 'SSL Days Remaining', ar: 'الأيام المتبقية لشهادة SSL' },
            admin: {
              readOnly: true,
              description: {
                en: 'Remaining days before TLS certificate expiration.',
                ar: 'عدد الأيام المتبقية قبل انتهاء شهادة SSL.',
              },
            },
          },
          {
            name: 'installedVersions',
            type: 'json',
            label: { en: 'Installed Versions Snapshot', ar: 'نسخ الحزم المثبتة' },
            admin: {
              readOnly: true,
              description: {
                en: 'Latest Node, Next.js, Payload, and Bunyaan package versions reported by the spoke.',
                ar: 'أحدث إصدارات Node وNext.js وPayload وحزم بنيان التي أبلغ عنها الموقع.',
              },
            },
          },
          {
            name: 'versionStatus',
            type: 'select',
            defaultValue: 'unknown',
            label: { en: 'Version Compliance Status', ar: 'حالة توافق الإصدارات' },
            options: [
              { label: 'Up to Date', value: 'up_to_date' },
              { label: 'Outdated', value: 'outdated' },
              { label: 'Security Advisory', value: 'advisory' },
              { label: 'Unknown', value: 'unknown' },
            ],
            admin: {
              readOnly: true,
              description: {
                en: 'Auto-evaluated against Baseline Versions and Security Advisories in Network Settings.',
                ar: 'تُقيّم تلقائياً مقارنة بالإصدارات القياسية والتنبيهات الأمنية في إعدادات الشبكة.',
              },
            },
          },
          {
            name: 'securityScore',
            type: 'number',
            min: 0,
            max: 100,
            defaultValue: 100,
            label: { en: 'Security Posture Score (0–100)', ar: 'مؤشر الأمان (0–100)' },
            admin: {
              readOnly: true,
              description: {
                en: 'Calculated automatically from automated posture checks reported by the spoke.',
                ar: 'يُحتسب تلقائياً من نتائج الفحص الأمني المرسلة من الموقع.',
              },
            },
          },
          {
            name: 'openPostureIssues',
            type: 'number',
            defaultValue: 0,
            label: { en: 'Open Posture Issues', ar: 'مشاكل الأمان المفتوحة' },
            admin: {
              readOnly: true,
              description: {
                en: 'Count of unresolved configuration/posture findings detected on this spoke.',
                ar: 'عدد ثغرات الإعداد غير المعالجة المكتشفة على هذا الموقع.',
              },
            },
          },
          {
            name: 'openIncidents',
            type: 'number',
            defaultValue: 0,
            label: { en: 'Open Security Incidents', ar: 'الحوادث الأمنية المفتوحة' },
            admin: {
              readOnly: true,
              description: {
                en: 'Count of open/acknowledged security incidents tracked in the Hub.',
                ar: 'عدد الحوادث الأمنية المفتوحة لهذا الموقع في المركز.',
              },
            },
          },
          {
            name: 'latestSummary',
            type: 'json',
            label: { en: 'Latest Metrics Summary', ar: 'ملخص القياسات الأخير' },
            admin: {
              readOnly: true,
              description: {
                en: 'Cached commerce, booking, content, and visitor KPIs pushed from the spoke.',
                ar: 'آخر مؤشرات المتجر والحجوزات والمحتوى والزوار المرسلة من الموقع.',
              },
            },
          },
        ],
      },
    ],
  }
}
