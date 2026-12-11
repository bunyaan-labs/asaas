let _templatesRegistered = false

export async function registerMultisitesNotificationTemplates(): Promise<void> {
  if (_templatesRegistered) return
  _templatesRegistered = true

  try {
    const rt: any = await import('@bunyaan/payload-realtime')
    if (typeof rt.registerNotificationTemplates !== 'function') return

    rt.registerNotificationTemplates({
      en: {
        'multisites.site_offline': {
          email: {
            subject: '[Multisites Alert] Site Offline: {{siteName}}',
            body: '<p><strong>{{siteName}}</strong> ({{siteUrl}}) failed {{failures}} consecutive health checks.</p><p>Last error: {{error}}</p>',
          },
          telegram: {
            text: '🔴 Site Offline: {{siteName}} ({{siteUrl}}) — {{error}}',
          },
          whatsapp: {
            text: 'Multisites Alert: {{siteName}} ({{siteUrl}}) is OFFLINE after {{failures}} failed checks.',
          },
          sms: {
            body: 'Multisites ALERT: {{siteName}} is OFFLINE. Error: {{error}}',
          },
          push: {
            title: 'Site Offline: {{siteName}}',
            body: '{{siteUrl}} failed {{failures}} consecutive checks.',
          },
        },
        'multisites.site_degraded': {
          email: {
            subject: '[Multisites Warning] Site Degraded: {{siteName}}',
            body: '<p><strong>{{siteName}}</strong> ({{siteUrl}}) reported degraded health status ({{reason}}).</p>',
          },
          telegram: {
            text: '🟠 Site Degraded: {{siteName}} — {{reason}}',
          },
          whatsapp: {
            text: 'Multisites Warning: {{siteName}} performance is degraded ({{reason}}).',
          },
          push: {
            title: 'Site Degraded: {{siteName}}',
            body: 'Degraded health status ({{reason}}).',
          },
        },
        'multisites.site_recovered': {
          email: {
            subject: '[Multisites] Site Recovered: {{siteName}}',
            body: '<p><strong>{{siteName}}</strong> ({{siteUrl}}) is back online ({{latencyMs}}ms).</p>',
          },
          telegram: {
            text: '🟢 Site Recovered: {{siteName}} is back online ({{latencyMs}}ms).',
          },
          push: {
            title: 'Site Recovered: {{siteName}}',
            body: 'Back online ({{latencyMs}}ms).',
          },
        },
        'multisites.ssl_expiring': {
          email: {
            subject: '[Multisites SSL Warning] {{siteName}} expires in {{days}} day(s)',
            body: '<p>The TLS certificate for <strong>{{siteName}}</strong> ({{siteUrl}}) expires in <strong>{{days}} day(s)</strong>.</p>',
          },
          telegram: {
            text: '⚠️ SSL Expiring: {{siteName}} certificate expires in {{days}} day(s).',
          },
          whatsapp: {
            text: 'Multisites SSL Warning: {{siteName}} certificate expires in {{days}} day(s).',
          },
          push: {
            title: 'SSL Expiring: {{siteName}}',
            body: 'Certificate expires in {{days}} day(s).',
          },
        },
        'multisites.security_incident': {
          email: {
            subject: '[Security {{severity}}] {{siteName}}: {{title}}',
            body: '<p><strong>{{title}}</strong> on <strong>{{siteName}}</strong> ({{siteUrl}})</p><p>{{description}}</p><p>Recommendation: {{recommendation}}</p>',
          },
          telegram: {
            text: '🛡️ Security [{{severity}}] on {{siteName}}: {{title}} (Occurrences: {{count}})',
          },
          whatsapp: {
            text: 'Security Alert [{{severity}}] on {{siteName}}: {{title}}',
          },
          sms: {
            body: 'SECURITY [{{severity}}] {{siteName}}: {{title}}',
          },
          push: {
            title: 'Security [{{severity}}]: {{siteName}}',
            body: '{{title}}',
          },
        },
        'multisites.network_event': {
          email: {
            subject: '[Multisites Event] {{siteName}}: {{title}}',
            body: '<p><strong>{{siteName}}</strong> ({{siteUrl}})</p><p>{{title}}</p>',
          },
          telegram: {
            text: '⚡ Event on {{siteName}}: {{title}}',
          },
          push: {
            title: '{{siteName}}',
            body: '{{title}}',
          },
        },
      },
      ar: {
        'multisites.site_offline': {
          email: {
            subject: '[تنبيه الشبكة] توقف الموقع: {{siteName}}',
            body: '<p>فشل الموقع <strong>{{siteName}}</strong> ({{siteUrl}}) في {{failures}} فحوصات متتالية.</p><p>الخطأ الأخير: {{error}}</p>',
          },
          telegram: {
            text: '🔴 توقف الموقع: {{siteName}} ({{siteUrl}}) — {{error}}',
          },
          whatsapp: {
            text: 'تنبيه شبكة المواقع: الموقع {{siteName}} ({{siteUrl}}) متوقف بعد {{failures}} فحوصات فاشلة.',
          },
          sms: {
            body: 'تنبيه شبكة المواقع: {{siteName}} متوقف. الخطأ: {{error}}',
          },
          push: {
            title: 'توقف الموقع: {{siteName}}',
            body: 'فشل الموقع في {{failures}} فحوصات متتالية.',
          },
        },
        'multisites.site_degraded': {
          email: {
            subject: '[تحذير الشبكة] انخفاض أداء الموقع: {{siteName}}',
            body: '<p>أبلغ الموقع <strong>{{siteName}}</strong> ({{siteUrl}}) عن انخفاض في الأداء ({{reason}}).</p>',
          },
          telegram: {
            text: '🟠 انخفاض أداء الموقع: {{siteName}} — {{reason}}',
          },
          whatsapp: {
            text: 'تحذير شبكة المواقع: أداء الموقع {{siteName}} منخفض ({{reason}}).',
          },
          push: {
            title: 'انخفاض أداء الموقع: {{siteName}}',
            body: 'انخفاض في الأداء ({{reason}}).',
          },
        },
        'multisites.site_recovered': {
          email: {
            subject: '[شبكة المواقع] عودة الموقع: {{siteName}}',
            body: '<p>عاد الموقع <strong>{{siteName}}</strong> ({{siteUrl}}) للعمل بنجاح ({{latencyMs}} مللي ثانية).</p>',
          },
          telegram: {
            text: '🟢 عودة الموقع: {{siteName}} للعمل بنجاح ({{latencyMs}}ms).',
          },
          push: {
            title: 'عودة الموقع: {{siteName}}',
            body: 'عاد للعمل بنجاح ({{latencyMs}} مللي ثانية).',
          },
        },
        'multisites.ssl_expiring': {
          email: {
            subject: '[تحذير SSL] شهادة {{siteName}} تنتهي خلال {{days}} يوم',
            body: '<p>تنتهي شهادة TLS للموقع <strong>{{siteName}}</strong> ({{siteUrl}}) خلال <strong>{{days}} يوم</strong>.</p>',
          },
          telegram: {
            text: '⚠️ قرب انتهاء شهادة SSL: {{siteName}} خلال {{days}} يوم.',
          },
          whatsapp: {
            text: 'تحذير SSL من شبكة المواقع: تنتهي شهادة {{siteName}} خلال {{days}} يوم.',
          },
          push: {
            title: 'قرب انتهاء شهادة SSL: {{siteName}}',
            body: 'تنتهي الشهادة خلال {{days}} يوم.',
          },
        },
        'multisites.security_incident': {
          email: {
            subject: '[تنبيه أمني {{severity}}] {{siteName}}: {{title}}',
            body: '<p><strong>{{title}}</strong> في موقع <strong>{{siteName}}</strong> ({{siteUrl}})</p><p>{{description}}</p><p>التوصية: {{recommendation}}</p>',
          },
          telegram: {
            text: '🛡️ حادث أمني [{{severity}}] في {{siteName}}: {{title}} (التكرارات: {{count}})',
          },
          whatsapp: {
            text: 'تنبيه أمني [{{severity}}] في {{siteName}}: {{title}}',
          },
          sms: {
            body: 'أمني [{{severity}}] {{siteName}}: {{title}}',
          },
          push: {
            title: 'تنبيه أمني [{{severity}}]: {{siteName}}',
            body: '{{title}}',
          },
        },
        'multisites.network_event': {
          email: {
            subject: '[حدث شبكة] {{siteName}}: {{title}}',
            body: '<p><strong>{{siteName}}</strong> ({{siteUrl}})</p><p>{{title}}</p>',
          },
          telegram: {
            text: '⚡ حدث في {{siteName}}: {{title}}',
          },
          push: {
            title: '{{siteName}}',
            body: '{{title}}',
          },
        },
      },
    })
  } catch {
    // @bunyaan/payload-realtime not mounted/available
  }
}

export function resetRegisteredMultisitesTemplatesForTest(): void {
  _templatesRegistered = false
}
