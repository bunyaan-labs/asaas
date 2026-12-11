'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  useDocumentInfo as useDocumentInfoIcon,
  useTranslation } from '@payloadcms/ui'
import { Calendar as CalendarIcon,
  Clock as ClockIcon,
  ExternalLink,
  Sparkles,
} from 'lucide-react'

/**
 * ResourceScheduleLinkField
 *
 * Visual UI widget rendered in the Resource edit view that shows the linked
 * working schedule and provides a 1-click shortcut to view or edit their timetable.
 */
export const ResourceScheduleLinkField: React.FC<{
  field?: any
  path?: string
}> = () => {
  const { id: docId } = useDocumentInfoIcon()
  const { i18n } = useTranslation()
  const isAr = i18n?.language?.startsWith('ar')

  const [schedule, setSchedule] = useState<{
    id: string
    name: string
    scheduleType?: string
    active?: boolean
    recurringSlotsCount?: number
  } | null>(null)
  const [loading, setLoading] = useState<boolean>(true)

  useEffect(() => {
    if (!docId) {
      //eslint-disable-next-line
      setLoading(false)
      return
    }

    const apiBase = typeof window !== 'undefined' ? `${window.location.origin}/api` : '/api'
    fetch(`${apiBase}/schedules?where[resource][equals]=${docId}&limit=1&depth=0`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.docs && data.docs.length > 0) {
          const s = data.docs[0]
          setSchedule({
            id: s.id,
            name: s.name,
            scheduleType: s.scheduleType,
            active: s.active,
            recurringSlotsCount: Array.isArray(s.recurringSlots) ? s.recurringSlots.length : 0,
          })
        } else {
          setSchedule(null)
        }
      })
      .catch(() => setSchedule(null))
      .finally(() => setLoading(false))
  }, [docId])

  if (!docId) {
    return (
      <div
        style={{
          padding: '1rem',
          borderRadius: '6px',
          border: '1px solid var(--theme-elevation-150, rgba(120,120,120,0.2))',
          backgroundColor: 'var(--theme-elevation-50)',
          marginTop: '0.5rem',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            color: 'var(--theme-text-light)',
          }}
        >
          <Sparkles style={{ color: 'var(--theme-primary-500, #3b82f6)' }} />
          <span style={{ fontSize: '13px' }}>
            {isAr
              ? 'عند حفظ هذا المورد، سيتم إنشاء جدول عمل قياسي له تلقائياً (من الإثنين إلى السبت).'
              : 'Upon saving this resource, a default working schedule (Mon–Sat) will be automatically created.'}
          </span>
        </div>
      </div>
    )
  }

  return (
    <div
      style={{
        padding: '1.25rem',
        borderRadius: '8px',
        border: '1px solid var(--theme-elevation-150, rgba(120,120,120,0.2))',
        backgroundColor: 'var(--theme-elevation-50, #141414)',
        marginTop: '0.75rem',
        marginBottom: '1rem',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem',
        }}
      >
        <div>
          <div
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '4px' }}
          >
            <CalendarIcon
              style={{ color: 'var(--theme-primary-500, #3b82f6)', fontSize: '1.2rem' }}
            />
            <span style={{ fontSize: '14px', fontWeight: 700, color: 'var(--theme-text)' }}>
              {isAr ? 'جدول العمل والمواعيد التشغيلية' : 'Operating Schedule & Working Hours'}
            </span>
            {schedule && (
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: 600,
                  padding: '2px 8px',
                  borderRadius: '12px',
                  backgroundColor: schedule.active
                    ? 'var(--theme-success-100, rgba(34,197,94,0.15))'
                    : 'var(--theme-elevation-150)',
                  color: schedule.active
                    ? 'var(--theme-success-600, #22c55e)'
                    : 'var(--theme-text-light)',
                }}
              >
                {schedule.active
                  ? isAr
                    ? 'مجدول ونشط'
                    : 'Active Schedule'
                  : isAr
                    ? 'غير مفعل'
                    : 'Inactive'}
              </span>
            )}
          </div>
          <p style={{ margin: 0, fontSize: '12px', color: 'var(--theme-text-light, #888)' }}>
            {schedule
              ? isAr
                ? `الجدول المرتبط: "${schedule.name}" (${schedule.recurringSlotsCount} أيام عمل أسبوعية).`
                : `Linked Schedule: "${schedule.name}" (${schedule.recurringSlotsCount} weekly active days).`
              : isAr
                ? 'لم يتم العثور على جدول مخصص. يمكنك إنشاء جدول عمل جديد لهذا المورد.'
                : 'No custom schedule found for this resource. You can create one below.'}
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem' }}>
          {schedule ? (
            <Link
              href={`/admin/collections/schedules/${schedule.id}`}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                fontSize: '12px',
                fontWeight: 600,
                padding: '6px 12px',
                borderRadius: '6px',
                backgroundColor: 'var(--theme-primary-500, #3b82f6)',
                color: '#ffffff',
                textDecoration: 'none',
              }}
            >
              <ClockIcon style={{ fontSize: '14px' }} />
              {isAr ? 'تعديل ساعات العمل والإجازات' : 'Edit Shifts & Time-Off'}
              <ExternalLink style={{ fontSize: '12px' }} />
            </Link>
          ) : (
            <Link
              href={`/admin/collections/schedules/create`}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                fontSize: '12px',
                fontWeight: 600,
                padding: '6px 12px',
                borderRadius: '6px',
                backgroundColor: 'var(--theme-primary-500, #3b82f6)',
                color: '#ffffff',
                textDecoration: 'none',
              }}
            >
              + {isAr ? 'إنشاء جدول مخصص' : 'Create Custom Schedule'}
            </Link>
          )}
        </div>
      </div>
    </div>
  )
}

export default ResourceScheduleLinkField
