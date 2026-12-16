// No `import 'only-server'` — pure computation, safe to import anywhere.
import type { ProposalView } from './types'
import { format } from 'date-fns'
import { TZDate } from '@date-fns/tz'
import { formatAIDate } from '../utils/dateDisplay'
import { isRtlLocale } from '@bunyaan/locale-utils'

// ---------------------------------------------------------------------------
// i18n helper
// ---------------------------------------------------------------------------

export type I18nFn = (key: string, vars?: Record<string, unknown>) => string

const EN_STRINGS: Record<string, string> = {
  'summary.header': 'Update {count} item(s) in {collection}',
  'op.create': 'Create',
  'op.update': 'Update',
  'op.delete': 'Delete',
  'op.publish': 'Publish',
  'op.unpublish': 'Unpublish',
  'summary.more': '+ {n} more',
  'summary.when.onApproval': '⏰ When: On approval',
  'summary.when.at': '⏰ When: {when}',
  'summary.scope': 'Nothing else will be changed.',
  'summary.risk': 'Risk: {level} — {reasons}',
  'risk.low': 'Low',
  'risk.medium': 'Medium',
  'risk.high': 'High',
  'risk.critical': 'Critical',
}

const AR_STRINGS: Record<string, string> = {
  'summary.header': 'تحديث {count} عنصر في {collection}',
  'op.create': 'إنشاء',
  'op.update': 'تعديل',
  'op.delete': 'حذف',
  'op.publish': 'نشر',
  'op.unpublish': 'إلغاء النشر',
  'summary.more': '+ {n} المزيد',
  'summary.when.onApproval': '⏰ الوقت: عند الموافقة',
  'summary.when.at': '⏰ الوقت: {when}',
  'summary.scope': 'لن يتغير أي شيء آخر.',
  'summary.risk': 'المخاطر: {level} — {reasons}',
  'risk.low': 'منخفض',
  'risk.medium': 'متوسط',
  'risk.high': 'مرتفع',
  'risk.critical': 'حرج',
}

function interpolate(template: string, vars: Record<string, unknown>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => String(vars[key] ?? `{${key}}`))
}

export function i18n(locale: string): I18nFn {
  const strings = isRtlLocale(locale) ? AR_STRINGS : EN_STRINGS
  return (key: string, vars?: Record<string, unknown>): string => {
    const template = strings[key] ?? key
    return vars ? interpolate(template, vars) : template
  }
}

// ---------------------------------------------------------------------------
// formatInZone — format a date string in a given timezone
// NOTE: @date-fns/tz v1 exports TZDate (not formatInTimeZone).
//       We use TZDate.tz() + format() from date-fns for correct timezone conversion.
// ---------------------------------------------------------------------------

export function formatInZone(
  dateStr: string | null | undefined,
  timezone: string,
  locale: string,
  dateFormat?: string | null,
): string {
  if (dateStr === null || dateStr === undefined) return '—'
  try {
    const hasCustomFormat = typeof dateFormat === 'string' && dateFormat.trim().length > 0
    const hasRegionLocale = typeof locale === 'string' && locale.includes('-')
    if (hasCustomFormat || hasRegionLocale) {
      return formatAIDate(dateStr, {
        dateLocale: locale,
        dateFormat: dateFormat ?? 'auto',
        fallbackLocale: locale,
        timeZone: timezone || 'UTC',
      })
    }
    const tzDate = TZDate.tz(timezone, new Date(dateStr))
    return format(tzDate, 'PPpp')
  } catch {
    return String(dateStr)
  }
}

// ---------------------------------------------------------------------------
// renderProposalSummary — §10.4 markdown-style summary
// ---------------------------------------------------------------------------

export function renderProposalSummary(
  proposal: ProposalView,
  opts: { locale: string; timezone: string; maxItems?: number },
): string {
  const t = i18n(opts.locale)
  const maxItems = opts.maxItems ?? 5
  const items = proposal.items ?? []
  const count = items.length
  const lines: string[] = []

  // Header line
  lines.push(t('summary.header', { count, collection: proposal.collectionLabel }))

  // Per-item bullets
  const visible = items.slice(0, maxItems)
  for (const item of visible) {
    const docTitle = item.documentTitle ?? item.documentId ?? '(new)'
    const opLabel = t(`op.${proposal.operation}`)
    const changeCount = item.changes?.length ?? 0
    lines.push(`• [${opLabel}] ${docTitle} — ${changeCount} change(s)`)
    // Show up to 3 field diffs per item
    for (const change of (item.changes ?? []).slice(0, 3)) {
      lines.push(`  ${change.label}: ${change.display.before} → ${change.display.after}`)
    }
  }

  // Truncation line
  if (count > maxItems) {
    lines.push(t('summary.more', { n: count - maxItems }))
  }

  // When line
  if (proposal.scheduleDisplay) {
    lines.push(t('summary.when.at', { when: proposal.scheduleDisplay }))
  } else {
    lines.push(t('summary.when.onApproval'))
  }

  // Scope line
  lines.push(t('summary.scope'))

  // Risk line
  const riskLabel = t(`risk.${proposal.risk.level}`)
  const reasons = proposal.risk.reasons.join(', ')
  lines.push(t('summary.risk', { level: riskLabel, reasons: reasons || '—' }))

  return lines.join('\n')
}
