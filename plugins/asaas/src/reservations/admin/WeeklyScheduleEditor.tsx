'use client'

import React, { useMemo, useCallback } from 'react'
import {
  useField as useFieldIcon,
  useForm,
  useFormFields,
  FieldError as FieldErrorIcon,
  useTranslation,
} from '@payloadcms/ui'
import {
  Sparkles as SparklesIcon,
  X as XIcon,
  Copy as CopyIcon,
  CalendarCheck,
  Sun as SunIcon,
  Moon as MoonIcon,
} from 'lucide-react'

export interface RecurringSlotItem {
  id?: string | null
  day: 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun'
  startTime: string
  endTime: string
}

interface DayConfig {
  key: 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun'
  labelEn: string
  labelAr: string
  shortEn: string
  shortAr: string
}

const DAYS: DayConfig[] = [
  { key: 'mon', labelEn: 'Monday', labelAr: 'الإثنين', shortEn: 'Mon', shortAr: 'إثنين' },
  { key: 'tue', labelEn: 'Tuesday', labelAr: 'الثلاثاء', shortEn: 'Tue', shortAr: 'ثلاثاء' },
  { key: 'wed', labelEn: 'Wednesday', labelAr: 'الأربعاء', shortEn: 'Wed', shortAr: 'أربعاء' },
  { key: 'thu', labelEn: 'Thursday', labelAr: 'الخميس', shortEn: 'Thu', shortAr: 'خميس' },
  { key: 'fri', labelEn: 'Friday', labelAr: 'الجمعة', shortEn: 'Fri', shortAr: 'جمعة' },
  { key: 'sat', labelEn: 'Saturday', labelAr: 'السبت', shortEn: 'Sat', shortAr: 'سبت' },
  { key: 'sun', labelEn: 'Sunday', labelAr: 'الأحد', shortEn: 'Sun', shortAr: 'أحد' },
]

const TIME_OPTIONS: string[] = []
for (let h = 6; h <= 23; h++) {
  for (let m = 0; m < 60; m += 15) {
    const hh = String(h).padStart(2, '0')
    const mm = String(m).padStart(2, '0')
    TIME_OPTIONS.push(`${hh}:${mm}`)
  }
}

/**
 * Generate a 24-character hexadecimal ObjectId matching MongoDB / Payload standard format
 */
function generateRowId(): string {
  const bytes = new Uint8Array(12)
  // crypto.getRandomValues is available in all modern browsers
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

/**
 * WeeklyScheduleEditor
 *
 * Interactive 7-Day Visual Scheduler with 1-Click Operating Presets,
 * live duration calculation, copy-to-all capabilities, and time range validation.
 *
 * Correctly interacts with Payload CMS 3 Array Form State architecture:
 * creates row metadata and nested field paths (`${path}.${index}.${subfield}`)
 * to prevent Payload server state reconciliation from reverting slot state.
 */
export const WeeklyScheduleEditor: React.FC<{
  field: any
  path: string
  readOnly?: boolean
}> = ({ field, path, readOnly = false }) => {
  const { errorMessage, showError } = useFieldIcon({
    hasRows: true,
    path,
  })
  const { getFields, dispatchFields, setModified } = useForm()
  const { i18n } = useTranslation()
  const isAr = i18n?.language?.startsWith('ar')

  // Reactively extract rows from Form state via useFormFields context selector.
  // Returning serialized JSON prevents unnecessary component re-renders on un-related field edits.
  const slotsJson = useFormFields(([fields]) => {
    if (!fields) return '[]'

    const rows = fields[path]?.rows
    const rowCount = Array.isArray(rows)
      ? rows.length
      : typeof fields[path]?.value === 'number'
        ? fields[path].value
        : 0

    const extracted: RecurringSlotItem[] = []
    for (let i = 0; i < rowCount; i++) {
      const day = fields[`${path}.${i}.day`]?.value as RecurringSlotItem['day']
      const startTime = fields[`${path}.${i}.startTime`]?.value as string
      const endTime = fields[`${path}.${i}.endTime`]?.value as string
      const id = (fields[`${path}.${i}.id`]?.value as string) || rows?.[i]?.id

      if (day) {
        extracted.push({
          id,
          day,
          startTime: startTime || '09:00',
          endTime: endTime || '17:00',
        })
      }
    }

    // Fallback: if raw value is an array
    if (extracted.length === 0 && Array.isArray(fields[path]?.value)) {
      return JSON.stringify(fields[path].value)
    }

    return JSON.stringify(extracted)
  })

  const slotsList: RecurringSlotItem[] = useMemo(() => {
    try {
      return JSON.parse(slotsJson) as RecurringSlotItem[]
    } catch {
      return []
    }
  }, [slotsJson])

  const slotsMap = useMemo(() => {
    const map = new Map<string, RecurringSlotItem>()
    for (const slot of slotsList) {
      if (slot?.day) {
        map.set(slot.day, slot)
      }
    }
    return map
  }, [slotsList])

  // Uniform updater that constructs complete Payload CMS 3 Array field form state
  const updateSlots = useCallback(
    (rawNextSlots: RecurringSlotItem[]) => {
      if (readOnly) return

      const dayOrder: Record<string, number> = {
        mon: 0,
        tue: 1,
        wed: 2,
        thu: 3,
        fri: 4,
        sat: 5,
        sun: 6,
      }
      const nextSlots = [...rawNextSlots].sort(
        (a, b) => (dayOrder[a.day] ?? 99) - (dayOrder[b.day] ?? 99),
      )

      const currentFields = getFields() || {}

      // Keep fields that do not belong to this array path
      const remainingFields: Record<string, any> = {}
      for (const [key, fieldState] of Object.entries(currentFields)) {
        if (key !== path && !key.startsWith(`${path}.`)) {
          remainingFields[key] = fieldState
        }
      }

      // Build rows metadata and subfields for the next slots
      const newFieldEntries: Record<string, any> = {}
      const newRowsMetadata: Array<{ id: string }> = []

      nextSlots.forEach((slot, index) => {
        const rowId = slot.id || generateRowId()
        newRowsMetadata.push({ id: rowId })

        newFieldEntries[`${path}.${index}.id`] = {
          initialValue: rowId,
          passesCondition: true,
          valid: true,
          value: rowId,
          isModified: true,
        }

        newFieldEntries[`${path}.${index}.day`] = {
          initialValue: slot.day,
          passesCondition: true,
          valid: true,
          value: slot.day,
          isModified: true,
        }

        newFieldEntries[`${path}.${index}.startTime`] = {
          initialValue: slot.startTime || '09:00',
          passesCondition: true,
          valid: true,
          value: slot.startTime || '09:00',
          isModified: true,
        }

        newFieldEntries[`${path}.${index}.endTime`] = {
          initialValue: slot.endTime || '17:00',
          passesCondition: true,
          valid: true,
          value: slot.endTime || '17:00',
          isModified: true,
        }
      })

      // Update parent array field
      const existingParent = currentFields[path] || {}
      const parentField = {
        ...existingParent,
        disableFormData: true,
        rows: newRowsMetadata,
        value: nextSlots.length,
        initialValue: existingParent.initialValue ?? nextSlots.length,
        isModified: true,
        valid: true,
      }

      const nextFormState = {
        ...remainingFields,
        [path]: parentField,
        ...newFieldEntries,
      }

      dispatchFields({
        type: 'REPLACE_STATE',
        state: nextFormState,
        optimize: false,
      })

      setModified(true)
    },
    [readOnly, getFields, dispatchFields, setModified, path],
  )

  // Toggle a single day on/off
  const toggleDay = useCallback(
    (dayKey: DayConfig['key']) => {
      if (readOnly) return
      const existing = slotsMap.get(dayKey)
      if (existing) {
        // Remove day
        updateSlots(slotsList.filter((s) => s.day !== dayKey))
      } else {
        // Add day with default 09:00 - 17:00
        updateSlots([
          ...slotsList,
          {
            id: generateRowId(),
            day: dayKey,
            startTime: '09:00',
            endTime: '17:00',
          },
        ])
      }
    },
    [readOnly, slotsMap, slotsList, updateSlots],
  )

  // Update time for a specific day
  const updateTime = useCallback(
    (dayKey: DayConfig['key'], fieldName: 'startTime' | 'endTime', newTime: string) => {
      if (readOnly) return
      const existing = slotsMap.get(dayKey)
      if (existing) {
        const updated = slotsList.map((s) => {
          if (s.day === dayKey) {
            return { ...s, [fieldName]: newTime }
          }
          return s
        })
        updateSlots(updated)
      } else {
        // Enable day with this time
        const newSlot: RecurringSlotItem = {
          id: generateRowId(),
          day: dayKey,
          startTime: fieldName === 'startTime' ? newTime : '09:00',
          endTime: fieldName === 'endTime' ? newTime : '17:00',
        }
        updateSlots([...slotsList, newSlot])
      }
    },
    [readOnly, slotsMap, slotsList, updateSlots],
  )

  // Copy one day's times to all active days
  const copyToAll = useCallback(
    (sourceDayKey: DayConfig['key']) => {
      if (readOnly) return
      const source = slotsMap.get(sourceDayKey)
      if (!source) return

      const updated = DAYS.map((d) => {
        const existing = slotsMap.get(d.key)
        return {
          id: existing?.id || generateRowId(),
          day: d.key,
          startTime: source.startTime,
          endTime: source.endTime,
        }
      })
      updateSlots(updated)
    },
    [readOnly, slotsMap, updateSlots],
  )

  // Presets
  const applyPreset = useCallback(
    (
      presetType:
        | 'enable_all'
        | 'standard_clinic'
        | 'weekdays'
        | 'all_week'
        | 'morning'
        | 'evening'
        | 'clear',
    ) => {
      if (readOnly) return
      switch (presetType) {
        case 'enable_all':
          updateSlots(
            DAYS.map((d) => {
              const existing = slotsMap.get(d.key)
              return {
                id: existing?.id || generateRowId(),
                day: d.key,
                startTime: existing?.startTime || '09:00',
                endTime: existing?.endTime || '17:00',
              }
            }),
          )
          break
        case 'standard_clinic':
          {
            const clinicDays: Array<{ day: DayConfig['key']; startTime: string; endTime: string }> =
              [
                { day: 'mon', startTime: '09:00', endTime: '17:00' },
                { day: 'tue', startTime: '09:00', endTime: '17:00' },
                { day: 'wed', startTime: '09:00', endTime: '17:00' },
                { day: 'thu', startTime: '09:00', endTime: '17:00' },
                { day: 'fri', startTime: '09:00', endTime: '17:00' },
                { day: 'sat', startTime: '10:00', endTime: '14:00' },
              ]
            updateSlots(
              clinicDays.map((item) => ({
                id: slotsMap.get(item.day)?.id || generateRowId(),
                ...item,
              })),
            )
          }
          break
        case 'weekdays':
          {
            const weekdayDays: Array<{
              day: DayConfig['key']
              startTime: string
              endTime: string
            }> = [
              { day: 'mon', startTime: '09:00', endTime: '17:00' },
              { day: 'tue', startTime: '09:00', endTime: '17:00' },
              { day: 'wed', startTime: '09:00', endTime: '17:00' },
              { day: 'thu', startTime: '09:00', endTime: '17:00' },
              { day: 'fri', startTime: '09:00', endTime: '17:00' },
            ]
            updateSlots(
              weekdayDays.map((item) => ({
                id: slotsMap.get(item.day)?.id || generateRowId(),
                ...item,
              })),
            )
          }
          break
        case 'all_week':
          updateSlots(
            DAYS.map((d) => ({
              id: slotsMap.get(d.key)?.id || generateRowId(),
              day: d.key,
              startTime: '09:00',
              endTime: '18:00',
            })),
          )
          break
        case 'morning':
          updateSlots(
            DAYS.slice(0, 6).map((d) => ({
              id: slotsMap.get(d.key)?.id || generateRowId(),
              day: d.key,
              startTime: '08:00',
              endTime: '14:00',
            })),
          )
          break
        case 'evening':
          updateSlots(
            DAYS.slice(0, 6).map((d) => ({
              id: slotsMap.get(d.key)?.id || generateRowId(),
              day: d.key,
              startTime: '14:00',
              endTime: '21:00',
            })),
          )
          break
        case 'clear':
          updateSlots([])
          break
      }
    },
    [readOnly, slotsMap, updateSlots],
  )

  // Calculate daily duration in hours & minutes
  const getDurationDisplay = (startTime: string, endTime: string) => {
    const [sh, sm] = (startTime || '09:00').split(':').map(Number)
    const [eh, em] = (endTime || '17:00').split(':').map(Number)
    const startMins = sh * 60 + sm
    const endMins = eh * 60 + em
    const diff = endMins - startMins

    if (diff <= 0) {
      return { isValid: false, text: isAr ? 'وقت غير صالح' : 'Invalid Range' }
    }
    const hrs = Math.floor(diff / 60)
    const mins = diff % 60
    if (mins === 0) {
      return { isValid: true, text: isAr ? `${hrs} س` : `${hrs} hrs` }
    }
    return { isValid: true, text: isAr ? `${hrs} س ${mins} د` : `${hrs}h ${mins}m` }
  }

  const activeDaysCount = slotsList.length

  return (
    <div
      style={{
        marginTop: '1rem',
        marginBottom: '1.5rem',
        borderRadius: '8px',
        border: '1px solid var(--theme-elevation-150, rgba(120, 120, 120, 0.2))',
        backgroundColor: 'var(--theme-elevation-50, #141414)',
        padding: '1.25rem',
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.75rem',
          marginBottom: '1rem',
          borderBottom: '1px solid var(--theme-elevation-100, rgba(120, 120, 120, 0.15))',
          paddingBottom: '0.75rem',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <CalendarCheck
              style={{ color: 'var(--theme-primary-500, #3b82f6)', fontSize: '1.2rem' }}
            />
            <span style={{ fontSize: '15px', fontWeight: 700, color: 'var(--theme-text)' }}>
              {isAr ? 'جدول ساعات العمل الأسبوعية' : 'Weekly Working Hours & Shifts'}
            </span>
            <span
              style={{
                fontSize: '11px',
                fontWeight: 600,
                padding: '2px 8px',
                borderRadius: '12px',
                backgroundColor:
                  activeDaysCount > 0
                    ? 'var(--theme-success-100, rgba(34,197,94,0.15))'
                    : 'var(--theme-elevation-150)',
                color:
                  activeDaysCount > 0
                    ? 'var(--theme-success-600, #22c55e)'
                    : 'var(--theme-text-light)',
              }}
            >
              {isAr ? `${activeDaysCount} أيام عمل نشطة` : `${activeDaysCount} Days Active`}
            </span>
          </div>
          <p
            style={{
              margin: '4px 0 0 0',
              fontSize: '12px',
              color: 'var(--theme-text-light, #888)',
            }}
          >
            {isAr
              ? 'حدد أيام وساعات العمل الأسبوعية لهذا المورد. يمكنك استخدام القوالب الجاهزة أدناه لملء الجدول بنقرة واحدة.'
              : 'Configure recurring operational hours for each day. Pick a quick preset or customize individual days.'}
          </p>
        </div>

        {/* 1-Click Presets Bar */}
        {!readOnly && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
            <span
              style={{
                fontSize: '11px',
                fontWeight: 600,
                color: 'var(--theme-text-light)',
                marginRight: '2px',
              }}
            >
              <SparklesIcon style={{ display: 'inline', marginRight: '3px' }} />
              {isAr ? 'قوالب سريعة:' : 'Quick Presets:'}
            </span>
            <button
              type="button"
              onClick={() => applyPreset('enable_all')}
              style={presetBtnStyle}
              title={isAr ? 'تفعيل جميع أيام الأسبوع' : 'Enable all 7 days'}
            >
              {isAr ? 'تفعيل الكل' : 'Enable All'}
            </button>
            <button
              type="button"
              onClick={() => applyPreset('standard_clinic')}
              style={presetBtnStyle}
              title={
                isAr ? 'الإثنين - الجمعة 9-5، السبت 10-2' : 'Mon-Fri 09:00-17:00, Sat 10:00-14:00'
              }
            >
              {isAr ? 'عيادة قياسي' : 'Standard Clinic'}
            </button>
            <button
              type="button"
              onClick={() => applyPreset('weekdays')}
              style={presetBtnStyle}
              title="Mon-Fri 09:00-17:00"
            >
              {isAr ? 'أيام الأسبوع (9-5)' : 'Weekdays 9-5'}
            </button>
            <button
              type="button"
              onClick={() => applyPreset('all_week')}
              style={presetBtnStyle}
              title="Mon-Sun 09:00-18:00"
            >
              {isAr ? 'كامل الأسبوع' : 'Full Week'}
            </button>
            <button
              type="button"
              onClick={() => applyPreset('morning')}
              style={presetBtnStyle}
              title="08:00-14:00"
            >
              <SunIcon style={{ display: 'inline', marginRight: '2px' }} />
              {isAr ? 'صباحي' : 'Morning'}
            </button>
            <button
              type="button"
              onClick={() => applyPreset('evening')}
              style={presetBtnStyle}
              title="14:00-21:00"
            >
              <MoonIcon style={{ display: 'inline', marginRight: '2px' }} />
              {isAr ? 'مسائي' : 'Evening'}
            </button>
            <button
              type="button"
              onClick={() => applyPreset('clear')}
              style={{ ...presetBtnStyle, color: 'var(--theme-error-500, #ef4444)' }}
              title={isAr ? 'إفراغ جميع الأيام' : 'Clear all days'}
            >
              <XIcon style={{ display: 'inline', marginRight: '2px' }} />
              {isAr ? 'تفريغ' : 'Clear'}
            </button>
          </div>
        )}
      </div>

      <FieldErrorIcon message={errorMessage} path={path} showError={showError} />

      {/* 7-Days Grid */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        {DAYS.map((day) => {
          const slot = slotsMap.get(day.key)
          const isEnabled = Boolean(slot)
          const startTime = slot?.startTime || '09:00'
          const endTime = slot?.endTime || '17:00'
          const duration = isEnabled ? getDurationDisplay(startTime, endTime) : null

          return (
            <div
              key={day.key}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '0.75rem',
                padding: '0.6rem 0.9rem',
                borderRadius: '6px',
                backgroundColor: isEnabled
                  ? 'var(--theme-elevation-100, rgba(255,255,255,0.03))'
                  : 'var(--theme-elevation-50, rgba(0,0,0,0.15))',
                border: isEnabled
                  ? '1px solid var(--theme-elevation-200, rgba(120,120,120,0.25))'
                  : '1px dashed var(--theme-elevation-150, rgba(120,120,120,0.15))',
                opacity: isEnabled ? 1 : 0.65,
                transition: 'all 0.15s ease',
              }}
            >
              {/* Day Toggle & Name */}
              <div
                style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: '160px' }}
              >
                <button
                  type="button"
                  disabled={readOnly}
                  onClick={() => toggleDay(day.key)}
                  style={{
                    width: '34px',
                    height: '20px',
                    borderRadius: '12px',
                    backgroundColor: isEnabled
                      ? 'var(--theme-primary-500, #3b82f6)'
                      : 'var(--theme-elevation-300, #4b5563)',
                    position: 'relative',
                    border: 'none',
                    cursor: readOnly ? 'default' : 'pointer',
                    transition: 'background-color 0.2s',
                    padding: 0,
                  }}
                  aria-label={`Toggle ${day.labelEn}`}
                >
                  <span
                    style={{
                      position: 'absolute',
                      top: '2px',
                      left: isEnabled ? '16px' : '2px',
                      width: '16px',
                      height: '16px',
                      borderRadius: '50%',
                      backgroundColor: '#ffffff',
                      transition: 'left 0.2s',
                      boxShadow: '0 1px 2px rgba(0,0,0,0.3)',
                    }}
                  />
                </button>

                <div>
                  <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--theme-text)' }}>
                    {isAr ? day.labelAr : day.labelEn}
                  </span>
                  <span
                    style={{
                      fontSize: '11px',
                      color: 'var(--theme-text-light)',
                      marginLeft: '6px',
                    }}
                  >
                    ({isAr ? day.shortAr : day.shortEn})
                  </span>
                </div>
              </div>

              {/* Time Pickers or Closed Label */}
              {isEnabled ? (
                <div
                  style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <span style={{ fontSize: '11px', color: 'var(--theme-text-light)' }}>
                      {isAr ? 'من:' : 'From:'}
                    </span>
                    <select
                      disabled={readOnly}
                      value={startTime}
                      onChange={(e) => updateTime(day.key, 'startTime', e.target.value)}
                      style={selectInputStyle}
                    >
                      {TIME_OPTIONS.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>

                  <span style={{ color: 'var(--theme-text-light)', fontSize: '12px' }}>—</span>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <span style={{ fontSize: '11px', color: 'var(--theme-text-light)' }}>
                      {isAr ? 'إلى:' : 'To:'}
                    </span>
                    <select
                      disabled={readOnly}
                      value={endTime}
                      onChange={(e) => updateTime(day.key, 'endTime', e.target.value)}
                      style={{
                        ...selectInputStyle,
                        borderColor:
                          duration && !duration.isValid
                            ? 'var(--theme-error-500, #ef4444)'
                            : 'var(--theme-elevation-200)',
                      }}
                    >
                      {TIME_OPTIONS.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Duration Pill */}
                  {duration && (
                    <span
                      style={{
                        fontSize: '11px',
                        fontWeight: 600,
                        padding: '2px 8px',
                        borderRadius: '4px',
                        backgroundColor: duration.isValid
                          ? 'var(--theme-elevation-200, rgba(255,255,255,0.06))'
                          : 'var(--theme-error-100, rgba(239,68,68,0.15))',
                        color: duration.isValid
                          ? 'var(--theme-text)'
                          : 'var(--theme-error-500, #ef4444)',
                      }}
                    >
                      {duration.text}
                    </span>
                  )}

                  {/* Copy to all button */}
                  {!readOnly && (
                    <button
                      type="button"
                      onClick={() => copyToAll(day.key)}
                      style={copyBtnStyle}
                      title={
                        isAr
                          ? `نسخ ساعات ${day.labelAr} لجميع الأيام`
                          : `Apply ${day.labelEn} hours to all days`
                      }
                    >
                      <CopyIcon style={{ fontSize: '11px', marginRight: '3px' }} />
                      {isAr ? 'تطبيق على الكل' : 'Copy to all'}
                    </button>
                  )}
                </div>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span
                    style={{
                      fontSize: '11px',
                      color: 'var(--theme-text-light)',
                      fontStyle: 'italic',
                      padding: '2px 8px',
                      borderRadius: '4px',
                      backgroundColor: 'var(--theme-elevation-100)',
                    }}
                  >
                    {isAr ? 'مغلق / يوم عطلة' : 'Closed / Day Off'}
                  </span>
                  {!readOnly && (
                    <button
                      type="button"
                      onClick={() => toggleDay(day.key)}
                      style={{
                        ...presetBtnStyle,
                        fontSize: '11px',
                        padding: '2px 8px',
                        borderColor: 'var(--theme-primary-500, #3b82f6)',
                        color: 'var(--theme-primary-500, #3b82f6)',
                      }}
                    >
                      + {isAr ? 'تفعيل اليوم' : 'Enable Day'}
                    </button>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

const presetBtnStyle: React.CSSProperties = {
  fontSize: '11px',
  fontWeight: 500,
  padding: '3px 8px',
  borderRadius: '4px',
  border: '1px solid var(--theme-elevation-200, rgba(120,120,120,0.3))',
  backgroundColor: 'var(--theme-elevation-100, rgba(255,255,255,0.05))',
  color: 'var(--theme-text)',
  cursor: 'pointer',
  transition: 'all 0.15s ease',
}

const copyBtnStyle: React.CSSProperties = {
  fontSize: '11px',
  fontWeight: 500,
  padding: '2px 7px',
  borderRadius: '4px',
  border: '1px solid var(--theme-elevation-200, rgba(120,120,120,0.25))',
  backgroundColor: 'transparent',
  color: 'var(--theme-text-light)',
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
}

const selectInputStyle: React.CSSProperties = {
  fontSize: '12px',
  fontWeight: 500,
  padding: '3px 6px',
  borderRadius: '4px',
  border: '1px solid var(--theme-elevation-200, rgba(120,120,120,0.3))',
  backgroundColor: 'var(--theme-elevation-150, #1e1e1e)',
  color: 'var(--theme-text)',
  cursor: 'pointer',
  outline: 'none',
}

export default WeeklyScheduleEditor
