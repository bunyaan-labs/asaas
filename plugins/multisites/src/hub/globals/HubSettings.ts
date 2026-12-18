import type { GlobalConfig } from 'payload'
import { isHubSuperAdmin, type NormalizedMultisitesOptions } from '../../utils/config'

export function createHubSettingsGlobal(options: NormalizedMultisitesOptions): GlobalConfig {
  const adminGroup = options.hub.adminGroup ?? { en: 'Network', ar: 'شبكة المواقع' }

  return {
    slug: 'multisites-hub-settings',
    label: {
      en: 'Network Settings',
      ar: 'إعدادات شبكة المواقع',
    },
    admin: {
      group: adminGroup as any,
    },
    access: {
      read: ({ req }) => isHubSuperAdmin(req),
      update: ({ req }) => isHubSuperAdmin(req),
    },
    fields: [
      {
        name: 'defaultPollIntervalMinutes',
        type: 'number',
        defaultValue: options.hub.pollIntervalMinutes,
        min: 1,
        label: { en: 'Default Poll Interval (Minutes)', ar: 'فترة الفحص الافتراضية (دقائق)' },
        admin: {
          description: {
            en: 'How often the Hub actively checks each spoke health & summary endpoint when active polling is enabled.',
            ar: 'كل كم دقيقة يتحقق المركز من صحة وملخص كل موقع مُدار عند تفعيل الفحص النشط.',
          },
        },
      },
      {
        name: 'offlineFailureThreshold',
        type: 'number',
        defaultValue: 2,
        min: 1,
        label: { en: 'Offline Failure Threshold', ar: 'عدد الإخفاقات لاعتبار الموقع غير متصل' },
        admin: {
          description: {
            en: 'Consecutive failed health checks before marking a site offline and dispatching downtime alerts.',
            ar: 'عدد محاولات الفحص الفاشلة المتتالية قبل اعتبار الموقع غير متصل وإرسال تنبيه التوقف.',
          },
        },
      },
      {
        name: 'sslWarningDays',
        type: 'number',
        defaultValue: 14,
        min: 1,
        label: { en: 'SSL Expiry Warning Window (Days)', ar: 'تنبيه انتهاء شهادة SSL (أيام)' },
        admin: {
          description: {
            en: 'Alert Super Admins when a managed site HTTPS TLS certificate expires within this many days.',
            ar: 'إرسال تنبيه للمشرفين عندما تقترب شهادة HTTPS للموقع من الانتهاء خلال هذا العدد من الأيام.',
          },
        },
      },
      {
        name: 'baselineVersions',
        type: 'group',
        label: { en: 'Baseline Versions', ar: 'الإصدارات القياسية' },
        admin: {
          description: {
            en: 'Minimum expected package versions across your fleet. Sites running older versions are flagged as Outdated.',
            ar: 'الحد الأدنى المتوقع لإصدارات الحزم في شبكتك؛ المواقع الأقدم تُعلّم كـ"إصدار قديم".',
          },
        },
        fields: [
          {
            name: 'node',
            type: 'text',
            defaultValue: '20.0.0',
            label: { en: 'Minimum Node.js Version', ar: 'أدنى إصدار Node.js' },
            admin: {
              description: {
                en: 'Expected Node.js runtime baseline (semver, e.g. 22.0.0).',
                ar: 'الإصدار القياسي لبيئة تشغيل Node.js (مثل 22.0.0).',
              },
            },
          },
          {
            name: 'next',
            type: 'text',
            defaultValue: '16.5.3',
            label: { en: 'Minimum Next.js Version', ar: 'أدنى إصدار Next.js' },
            admin: {
              description: {
                en: 'Expected Next.js framework version across connected sites.',
                ar: 'إصدار Next.js المتوقع عبر المواقع المرتبطة.',
              },
            },
          },
          {
            name: 'payload',
            type: 'text',
            defaultValue: '3.97.0',
            label: { en: 'Minimum Payload CMS Version', ar: 'أدنى إصدار Payload CMS' },
            admin: {
              description: {
                en: 'Expected Payload CMS core version; also checks lockstep mismatches.',
                ar: 'إصدار نواة Payload المتوقع؛ يتم أيضاً رصد عدم تطابق حزم @payloadcms.',
              },
            },
          },
          {
            name: 'asaas',
            type: 'text',
            defaultValue: '1.0.0',
            label: { en: 'Minimum @bunyaan/asaas Version', ar: 'أدنى إصدار @bunyaan/asaas' },
            admin: {
              description: {
                en: 'Expected Asaas platform plugin version across Asaas spokes.',
                ar: 'إصدار إضافة أساس المتوقع في المواقع المعتمدة عليها.',
              },
            },
          },
          {
            name: 'multisites',
            type: 'text',
            defaultValue: '0.1.0',
            label: {
              en: 'Minimum @bunyaan/payload-multisites Version',
              ar: 'أدنى إصدار إضافة شبكة المواقع',
            },
            admin: {
              description: {
                en: 'Expected agent plugin version running on connected spoke sites.',
                ar: 'إصدار وكيل شبكة المواقع المتوقع في المواقع المرتبطة.',
              },
            },
          },
        ],
      },
      {
        name: 'securityAdvisories',
        type: 'json',
        defaultValue: [],
        label: { en: 'Security Advisories Manifest', ar: 'قائمة التنبيهات الأمنية للحزم' },
        admin: {
          description: {
            en: 'Optional JSON array of advisory rules ({ packageName, affectedBelow, fixedIn, severity, title, cve }) evaluated against spoke installedVersions.',
            ar: 'مصفوفة JSON اختيارية لقواعد الثغرات الأمنية يتم تقييمها تلقائياً مقابل إصدارات الحزم المثبتة في كل موقع.',
          },
        },
      },
      {
        name: 'retentionDays',
        type: 'group',
        label: { en: 'History Retention (Days)', ar: 'مدة الاحتفاظ بالسجلات (أيام)' },
        admin: {
          description: {
            en: 'Automatic pruning schedule used by the multisites:prune-history job.',
            ar: 'جدولة الحذف التلقائي للسجلات التاريخية القديمة عبر مهمة التنظيف.',
          },
        },
        fields: [
          {
            name: 'healthChecks',
            type: 'number',
            defaultValue: 30,
            min: 1,
            label: { en: 'Health Checks (Days)', ar: 'فحوصات الصحة (أيام)' },
          },
          {
            name: 'events',
            type: 'number',
            defaultValue: 90,
            min: 1,
            label: { en: 'Network Events (Days)', ar: 'أحداث الشبكة (أيام)' },
          },
          {
            name: 'auditLogs',
            type: 'number',
            defaultValue: 365,
            min: 7,
            label: { en: 'Audit Logs (Days)', ar: 'سجلات التدقيق (أيام)' },
          },
        ],
      },
      {
        name: 'realtime',
        type: 'group',
        label: { en: 'Bunyaan Realtime Cloud Streaming', ar: 'البث المباشر عبر سحابة بنيان' },
        admin: {
          description: {
            en: 'Live KPI dashboard streaming settings. Self-Hosted Hubs require an active Bunyaan Realtime Cloud subscription (`mode: saas` + active plan) under Globals → Notification Settings.',
            ar: 'إعدادات البث الفوري للوحة التحكم؛ يتطلب المركز المستضاف ذاتياً اشتراكاً سارياً في سحابة بنيان من إعدادات الإشعارات.',
          },
        },
        fields: [
          {
            name: 'coalesceWindowMs',
            type: 'number',
            defaultValue: 1000,
            min: 100,
            label: {
              en: 'KPI Coalesce Window (ms)',
              ar: 'نافذة تجميع تحديثات المؤشرات (مللي ثانية)',
            },
            admin: {
              description: {
                en: 'Batches rapid live metric updates per site before broadcasting over WebSockets.',
                ar: 'يجمع التحديثات السريعة لكل موقع قبل بثها لتقليل استهلاك الاتصال.',
              },
            },
          },
          {
            name: 'liveEventToasts',
            type: 'select',
            defaultValue: 'critical_high',
            label: { en: 'Live Toast Alerts in Dashboard', ar: 'التنبيهات المنبثقة المباشرة' },
            options: [
              { label: 'Critical & High Only', value: 'critical_high' },
              { label: 'All Events', value: 'all' },
              { label: 'Off', value: 'off' },
            ],
            admin: {
              description: {
                en: 'Controls which incoming fleet events trigger toast banners while viewing the Network Dashboard.',
                ar: 'يحدد الأحداث التي تُظهر تنبيهاً فورياً أثناء فتح لوحة قيادة شبكة المواقع.',
              },
            },
          },
          {
            name: 'enablePresence',
            type: 'checkbox',
            defaultValue: true,
            label: { en: 'Enable Super Admin Presence', ar: 'إظهار المشرفين المتصلين حالياً' },
            admin: {
              description: {
                en: 'Shows active Super Admins on the dashboard and tells spokes to pulse live visitor counts.',
                ar: 'يعرض المشرفين المتصلين حالياً ويفعّل البث السريع لعدد الزوار النشطين.',
              },
            },
          },
          {
            name: 'enableSoundForCritical',
            type: 'checkbox',
            defaultValue: true,
            label: { en: 'Highlight Critical Alerts', ar: 'إبراز التنبيهات الحرجة' },
          },
        ],
      },
      {
        name: 'alerting',
        type: 'group',
        label: { en: 'Fleet Alerting & Notifications', ar: 'تنبيهات شبكة المواقع' },
        admin: {
          description: {
            en: 'With an active Bunyaan Realtime Cloud subscription (or Managed hub.bunyaan.io), alerts fan out identically to website notifications across Admin Bell, WebSockets, Email, Push, Telegram, WhatsApp, and SMS. On a Self-Hosted Hub without an active subscription, enabled triggers below are delivered ONLY through Email using your own SMTP server.',
            ar: 'عند تفعيل اشتراك سحابة بنيان الفورية (أو استخدام السحابة المدارة hub.bunyaan.io) تُرسل التنبيهات عبر كافة القنوات مثل إشعارات الموقع تماماً. وفي المركز المستضاف ذاتياً بدون اشتراك ساري، تُرسل التنبيهات المفعّلة أدناه عبر البريد الإلكتروني (SMTP) الخاص بك فقط.',
          },
        },
        fields: [
          {
            name: 'notifyOnOffline',
            type: 'checkbox',
            defaultValue: true,
            label: { en: 'Site Goes Offline', ar: 'توقف أحد المواقع' },
          },
          {
            name: 'notifyOnRecovery',
            type: 'checkbox',
            defaultValue: true,
            label: { en: 'Site Recovers', ar: 'عودة موقع للعمل' },
          },
          {
            name: 'notifyOnSslExpiring',
            type: 'checkbox',
            defaultValue: true,
            label: { en: 'SSL Expiring Soon', ar: 'قرب انتهاء شهادة SSL' },
          },
          {
            name: 'notifyOnCriticalIncident',
            type: 'checkbox',
            defaultValue: true,
            label: { en: 'Critical Security Incident', ar: 'حادث أمني حرج' },
          },
          {
            name: 'notifyOnHighIncident',
            type: 'checkbox',
            defaultValue: true,
            label: { en: 'High-Severity Security Incident', ar: 'حادث أمني عالي الخطورة' },
          },
          {
            name: 'notifyOnHighValueOrder',
            type: 'checkbox',
            defaultValue: false,
            label: { en: 'High-Value Order Events', ar: 'طلبات الشراء ذات القيمة المرتفعة' },
          },
          {
            name: 'channels',
            type: 'json',
            defaultValue: ['alert', 'realtime', 'email', 'push', 'telegram'],
            label: { en: 'Alert Delivery Channels', ar: 'قنوات توصيل التنبيهات' },
            admin: {
              description: {
                en: 'Channels passed to Bunyaan Realtime Cloud (alert, realtime, email, push, telegram, slack, sms).',
                ar: 'القنوات المعتمدة لإرسال التنبيهات عبر سحابة بنيان.',
              },
            },
          },
        ],
      },
      {
        name: 'sso',
        type: 'group',
        label: { en: 'Super Admin Single Sign-On (SSO)', ar: 'الدخول الموحد للمشرف العام (SSO)' },
        admin: {
          description: {
            en: 'Controls one-click POST SSO from Hub to Spokes. Only matches existing local admin emails on the spoke.',
            ar: 'يتحكم في الدخول الموحد بنقرة واحدة؛ يطابق بريد المشرف الموجود مسبقاً فقط في الموقع التابع.',
          },
        },
        fields: [
          {
            name: 'enabled',
            type: 'checkbox',
            defaultValue: true,
            label: { en: 'Enable Fleet Admin SSO', ar: 'تفعيل الدخول الموحد' },
          },
          {
            name: 'ticketTtlSeconds',
            type: 'number',
            defaultValue: 30,
            min: 10,
            max: 60,
            label: { en: 'SSO Ticket Lifetime (Seconds)', ar: 'صلاحية تذكرة الدخول (ثوانٍ)' },
            admin: {
              description: {
                en: 'Short single-use ticket lifetime (10–60s) sent via auto-submitted POST form.',
                ar: 'مدة صلاحية تذكرة الدخول لمرة واحدة (من 10 إلى 60 ثانية).',
              },
            },
          },
        ],
      },
    ],
  }
}
