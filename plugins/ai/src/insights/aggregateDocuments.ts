import 'only-server'
import type { Payload } from 'payload'
import { TZDate } from '@date-fns/tz'
import {
  startOfHour,
  startOfDay,
  startOfWeek,
  startOfMonth,
  startOfQuarter,
  startOfYear,
  format,
} from 'date-fns'
import { assertReadable, type EffectivePolicy } from '../access/dataAccess'
import { buildSelect } from '../access/schemaSummary'
import { redactDocument } from '../access/redact'
import { getAIPluginOptions, DEFAULT_PII_EXCLUDES } from '../plugin/options'
import { ToolUserError } from '../errors'
import type { BucketType, MetricOp, ChartQuery } from './chartSpec'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface AggregateInput {
  collection: string
  where?: Record<string, unknown>
  groupBy: {
    field: string
    bucket: BucketType
  }
  metric: {
    op: MetricOp
    field?: string
  }
  splitBy?: string
  range?: {
    from: string
    to: string
  }
}

export interface AggregateResult {
  rows: Array<Record<string, string | number | null>>
  xKey: string
  xKind: 'time' | 'category' | 'number'
  xLabel: string
  series: Array<{
    key: string
    label: string
    format: 'number' | 'currency' | 'percent'
    currency?: string
  }>
  scannedDocs: number
  truncated: boolean
}

export interface AggregateContext {
  payload: Payload
  policyMap: Map<string, EffectivePolicy>
  timezone: string
  locale: string
  req?: { user?: unknown }
}

// ---------------------------------------------------------------------------
// Field validation helpers
// ---------------------------------------------------------------------------

function validateFieldNotExcluded(
  fieldPath: string,
  excludeFields: string[],
  piiExcludes: readonly string[],
): void {
  const topLevel = fieldPath.split('.')[0]!
  if (excludeFields.includes(fieldPath) || excludeFields.includes(topLevel)) {
    throw new ToolUserError(`Field '${fieldPath}' is excluded from AI access`)
  }
  if (piiExcludes.includes(fieldPath) || piiExcludes.includes(topLevel)) {
    throw new ToolUserError(
      `Field '${fieldPath}' is PII-excluded and cannot be used in aggregations`,
    )
  }
}

function getFieldConfig(payload: Payload, collection: string, fieldPath: string) {
  const col = payload.config.collections.find((c) => c.slug === collection)
  if (!col) return null

  // Handle nested paths
  const segments = fieldPath.split('.')
  let fields = col.fields
  let currentField: (typeof fields)[number] | null = null

  for (const segment of segments) {
    currentField = fields.find((f) => 'name' in f && f.name === segment) ?? null
    if (!currentField) return null

    // Navigate into nested fields
    if ('fields' in currentField && currentField.fields) {
      fields = currentField.fields
    }
  }

  return currentField
}

function isRelationshipField(field: unknown): field is {
  type: 'relationship'
  relationTo: string | string[]
  hasMany?: boolean
} {
  return (
    typeof field === 'object' &&
    field !== null &&
    'type' in field &&
    (field as { type: string }).type === 'relationship'
  )
}

function isDateField(field: unknown): field is { type: 'date' } {
  return (
    typeof field === 'object' &&
    field !== null &&
    'type' in field &&
    (field as { type: string }).type === 'date'
  )
}

function isNumberField(field: unknown): field is { type: 'number' } {
  return (
    typeof field === 'object' &&
    field !== null &&
    'type' in field &&
    (field as { type: string }).type === 'number'
  )
}

// ---------------------------------------------------------------------------
// Bucket helpers
// ---------------------------------------------------------------------------

function bucketTimestamp(date: Date, bucket: BucketType, tz: string): string {
  const tzDate = new TZDate(date, tz)

  switch (bucket) {
    case 'hour':
      return format(startOfHour(tzDate), "yyyy-MM-dd'T'HH:00")
    case 'day':
      return format(startOfDay(tzDate), 'yyyy-MM-dd')
    case 'week':
      return format(startOfWeek(tzDate), 'yyyy-MM-dd')
    case 'month':
      return format(startOfMonth(tzDate), 'yyyy-MM')
    case 'quarter':
      return format(startOfQuarter(tzDate), 'yyyy-QQQ')
    case 'year':
      return format(startOfYear(tzDate), 'yyyy')
    case 'none':
    default:
      return String(date.getTime())
  }
}

function generateTimeBuckets(
  from: Date,
  to: Date,
  bucket: BucketType,
  tz: string,
  maxPoints: number,
): string[] {
  if (bucket === 'none') return []

  const buckets: string[] = []
  const tzFrom = new TZDate(from, tz)
  const tzTo = new TZDate(to, tz)

  let current = tzFrom
  const startFn = {
    hour: startOfHour,
    day: startOfDay,
    week: startOfWeek,
    month: startOfMonth,
    quarter: startOfQuarter,
    year: startOfYear,
  }[bucket]

  const incrementMs = {
    hour: 60 * 60 * 1000,
    day: 24 * 60 * 60 * 1000,
    week: 7 * 24 * 60 * 60 * 1000,
    month: 30 * 24 * 60 * 60 * 1000, // Approximate
    quarter: 91 * 24 * 60 * 60 * 1000, // Approximate
    year: 365 * 24 * 60 * 60 * 1000, // Approximate
  }[bucket]

  current = startFn(current)
  while (current <= tzTo && buckets.length < maxPoints) {
    buckets.push(bucketTimestamp(current, bucket, tz))
    current = new TZDate(current.getTime() + incrementMs, tz)
  }

  return buckets
}

// ---------------------------------------------------------------------------
// Aggregation helpers
// ---------------------------------------------------------------------------

function computeAggregate(values: number[], op: MetricOp): number {
  if (values.length === 0) return 0

  switch (op) {
    case 'count':
      return values.length
    case 'sum':
      return values.reduce((a, b) => a + b, 0)
    case 'avg':
      return values.reduce((a, b) => a + b, 0) / values.length
    case 'min':
      return Math.min(...values)
    case 'max':
      return Math.max(...values)
  }
}

// ---------------------------------------------------------------------------
// Label resolution for relationships
// ---------------------------------------------------------------------------

async function resolveRelationshipLabels(
  payload: Payload,
  relationTo: string,
  ids: string[],
  req?: { user?: unknown },
): Promise<Map<string, string>> {
  const labels = new Map<string, string>()
  if (ids.length === 0) return labels

  // Find the useAsTitle field for the related collection
  const col = payload.config.collections.find((c) => c.slug === relationTo)
  const useAsTitle = typeof col?.admin?.useAsTitle === 'string' ? col.admin.useAsTitle : 'id'

  try {
    const result = await payload.find({
      collection: relationTo as never,
      where: { id: { in: ids } },
      limit: ids.length,
      depth: 0,
      overrideAccess: false,
      req: req as never,
      select: { [useAsTitle]: true } as never,
    })

    for (const doc of result.docs) {
      const id = (doc as Record<string, unknown>).id as string
      const title = (doc as Record<string, unknown>)[useAsTitle]
      labels.set(id, typeof title === 'string' ? title : id)
    }
  } catch {
    // Fall back to IDs
    for (const id of ids) {
      labels.set(id, id)
    }
  }

  return labels
}

// ---------------------------------------------------------------------------
// Currency detection
// ---------------------------------------------------------------------------

function detectCurrency(payload: Payload, collection: string, fieldPath: string): string | null {
  // Check field name conventions: priceInGBP, amountUSD, costEUR, etc.
  const match = fieldPath.match(/(?:in|_)([A-Z]{3})$/i)
  if (match) {
    return match[1]!.toUpperCase()
  }

  // Check field admin config (if any)
  const field = getFieldConfig(payload, collection, fieldPath)
  if (field && 'admin' in field && typeof field.admin === 'object' && field.admin) {
    const admin = field.admin as Record<string, unknown>
    if (typeof admin.currency === 'string') {
      return admin.currency.toUpperCase()
    }
  }

  return null
}

// ---------------------------------------------------------------------------
// Main aggregation function
// ---------------------------------------------------------------------------

export async function aggregateDocuments(
  ctx: AggregateContext,
  input: AggregateInput,
): Promise<AggregateResult> {
  const { payload, policyMap, timezone, req } = ctx
  const opts = getAIPluginOptions(payload)

  // Get limits from plugin config
  const maxScanDocs = opts.insights?.maxScanDocs ?? 10000
  const maxPoints = opts.insights?.maxPoints ?? 100

  // Validate collection access
  const policy = assertReadable(policyMap, input.collection)

  // Validate fields are not excluded
  validateFieldNotExcluded(input.groupBy.field, policy.excludeFields, DEFAULT_PII_EXCLUDES)
  if (input.metric.field) {
    validateFieldNotExcluded(input.metric.field, policy.excludeFields, DEFAULT_PII_EXCLUDES)
  }
  if (input.splitBy) {
    validateFieldNotExcluded(input.splitBy, policy.excludeFields, DEFAULT_PII_EXCLUDES)
  }

  // Determine field types
  const groupByField = getFieldConfig(payload, input.collection, input.groupBy.field)
  const metricField = input.metric.field
    ? getFieldConfig(payload, input.collection, input.metric.field)
    : null
  const splitByField = input.splitBy
    ? getFieldConfig(payload, input.collection, input.splitBy)
    : null

  const isTimeBased = isDateField(groupByField) && input.groupBy.bucket !== 'none'
  const isGroupByRelationship = isRelationshipField(groupByField)
  const isSplitByRelationship = splitByField && isRelationshipField(splitByField)

  // Build where clause with range filter
  let where = input.where ?? {}
  if (input.range && isTimeBased) {
    where = {
      ...where,
      [input.groupBy.field]: {
        greater_than_equal: input.range.from,
        less_than_equal: input.range.to,
      },
    }
  }

  // Build select to only fetch needed fields
  const fieldsToSelect = [input.groupBy.field]
  if (input.metric.field) fieldsToSelect.push(input.metric.field)
  if (input.splitBy) fieldsToSelect.push(input.splitBy)

  // Scan documents with pagination
  const pageSize = 1000
  let scannedDocs = 0
  let truncated = false
  const allDocs: Record<string, unknown>[] = []

  let page = 1
  while (scannedDocs < maxScanDocs) {
    const result = await payload.find({
      collection: input.collection as never,
      where: where as never,
      limit: Math.min(pageSize, maxScanDocs - scannedDocs),
      page,
      depth: 0,
      overrideAccess: false,
      req: req as never,
      select: buildSelect(policy.excludeFields) as never,
    })

    for (const doc of result.docs) {
      const redacted = redactDocument(doc as Record<string, unknown>, policy.excludeFields)
      allDocs.push(redacted)
      scannedDocs++
      if (scannedDocs >= maxScanDocs) {
        truncated = result.totalDocs > scannedDocs
        break
      }
    }

    if (!result.hasNextPage || scannedDocs >= maxScanDocs) {
      truncated = result.totalDocs > scannedDocs
      break
    }
    page++
  }

  // Build aggregation buckets
  // Map<groupKey, Map<splitKey, number[]>>
  const buckets = new Map<string, Map<string, number[]>>()
  const splitKeys = new Set<string>()

  for (const doc of allDocs) {
    // Get group key
    let groupValue = doc[input.groupBy.field]
    // Handle relationship IDs
    if (typeof groupValue === 'object' && groupValue !== null && 'id' in groupValue) {
      groupValue = (groupValue as { id: unknown }).id
    }
    if (groupValue === null || groupValue === undefined) continue

    let groupKey: string
    if (isTimeBased && (typeof groupValue === 'string' || groupValue instanceof Date)) {
      const date = new Date(groupValue as string)
      groupKey = bucketTimestamp(date, input.groupBy.bucket, timezone)
    } else {
      groupKey = String(groupValue)
    }

    // Get split key
    let splitKey = '_total'
    if (input.splitBy) {
      let splitValue = doc[input.splitBy]
      // Handle relationship IDs
      if (typeof splitValue === 'object' && splitValue !== null && 'id' in splitValue) {
        splitValue = (splitValue as { id: unknown }).id
      }
      if (splitValue !== null && splitValue !== undefined) {
        splitKey = String(splitValue)
        splitKeys.add(splitKey)
      }
    }

    // Get metric value
    let metricValue = 1 // Default for count
    if (input.metric.field && input.metric.op !== 'count') {
      const rawValue = doc[input.metric.field]
      if (typeof rawValue === 'number') {
        metricValue = rawValue
      } else if (typeof rawValue === 'string') {
        const parsed = parseFloat(rawValue)
        if (!isNaN(parsed)) metricValue = parsed
      }
    }

    // Add to buckets
    if (!buckets.has(groupKey)) {
      buckets.set(groupKey, new Map())
    }
    const splitMap = buckets.get(groupKey)!
    if (!splitMap.has(splitKey)) {
      splitMap.set(splitKey, [])
    }
    splitMap.get(splitKey)!.push(metricValue)
  }

  // Fill empty time buckets with 0
  if (isTimeBased && input.range) {
    const from = new Date(input.range.from)
    const to = new Date(input.range.to)
    const timeBuckets = generateTimeBuckets(from, to, input.groupBy.bucket, timezone, maxPoints)

    for (const bucket of timeBuckets) {
      if (!buckets.has(bucket)) {
        buckets.set(bucket, new Map())
      }
    }
  }

  // Sort bucket keys
  const sortedGroupKeys = Array.from(buckets.keys()).sort()

  // Limit to maxPoints
  let finalGroupKeys = sortedGroupKeys
  if (sortedGroupKeys.length > maxPoints) {
    finalGroupKeys = sortedGroupKeys.slice(0, maxPoints)
    truncated = true
  }

  // Merge splits beyond 6 into "Other"
  let finalSplitKeys = Array.from(splitKeys)
  let hasOther = false
  if (finalSplitKeys.length > 6) {
    // Keep top 5 by total count, merge rest into "Other"
    const splitTotals = new Map<string, number>()
    for (const [, splitMap] of buckets) {
      for (const [splitKey, values] of splitMap) {
        const current = splitTotals.get(splitKey) ?? 0
        splitTotals.set(splitKey, current + computeAggregate(values, input.metric.op))
      }
    }
    const sortedSplits = Array.from(splitTotals.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([k]) => k)
    finalSplitKeys = sortedSplits.slice(0, 5)
    hasOther = true
  }

  // Resolve relationship labels for groupBy and splitBy
  let groupByLabels = new Map<string, string>()
  let splitByLabels = new Map<string, string>()

  if (isGroupByRelationship) {
    const relationTo = Array.isArray(groupByField.relationTo)
      ? groupByField.relationTo[0]
      : groupByField.relationTo
    groupByLabels = await resolveRelationshipLabels(payload, relationTo, finalGroupKeys, req)
  }

  if (isSplitByRelationship && splitByField) {
    const relationTo = Array.isArray(splitByField.relationTo)
      ? splitByField.relationTo[0]
      : splitByField.relationTo
    splitByLabels = await resolveRelationshipLabels(payload, relationTo, finalSplitKeys, req)
  }

  // Build rows
  const rows: Array<Record<string, string | number | null>> = []
  const seriesKeys = input.splitBy
    ? hasOther
      ? [...finalSplitKeys, '_other']
      : finalSplitKeys
    : ['_value']

  for (const groupKey of finalGroupKeys) {
    const splitMap = buckets.get(groupKey) ?? new Map()
    const row: Record<string, string | number | null> = {}

    // X value: use label if relationship, otherwise raw key
    row._x = isGroupByRelationship ? (groupByLabels.get(groupKey) ?? groupKey) : groupKey

    if (input.splitBy) {
      for (const splitKey of finalSplitKeys) {
        const values = splitMap.get(splitKey) ?? []
        const label =
          isSplitByRelationship && splitByLabels.has(splitKey)
            ? splitByLabels.get(splitKey)!
            : splitKey
        row[label] = computeAggregate(values, input.metric.op)
      }

      // Handle "Other" bucket
      if (hasOther) {
        let otherValues: number[] = []
        for (const [splitKey, values] of splitMap) {
          if (!finalSplitKeys.includes(splitKey)) {
            otherValues = [...otherValues, ...values]
          }
        }
        row['Other'] = computeAggregate(otherValues, input.metric.op)
      }
    } else {
      const allValues: number[] = []
      for (const values of splitMap.values()) {
        allValues.push(...values)
      }
      row._value = computeAggregate(allValues, input.metric.op)
    }

    rows.push(row)
  }

  // Build series info
  const series: AggregateResult['series'] = []

  if (input.splitBy) {
    for (const splitKey of finalSplitKeys) {
      const label =
        isSplitByRelationship && splitByLabels.has(splitKey)
          ? splitByLabels.get(splitKey)!
          : splitKey
      series.push({
        key: label,
        label,
        format: 'number',
      })
    }
    if (hasOther) {
      series.push({
        key: 'Other',
        label: 'Other',
        format: 'number',
      })
    }
  } else {
    // Detect currency
    const currency =
      input.metric.field && isNumberField(metricField)
        ? detectCurrency(payload, input.collection, input.metric.field)
        : null

    series.push({
      key: '_value',
      label:
        input.metric.op === 'count'
          ? 'Count'
          : `${input.metric.op.charAt(0).toUpperCase() + input.metric.op.slice(1)} of ${input.metric.field ?? 'value'}`,
      format: currency ? 'currency' : 'number',
      currency: currency ?? undefined,
    })
  }

  // Determine x-axis kind and label
  let xKind: 'time' | 'category' | 'number'
  if (isTimeBased) {
    xKind = 'time'
  } else if (isNumberField(groupByField)) {
    xKind = 'number'
  } else {
    xKind = 'category'
  }

  const xLabel =
    isGroupByRelationship && typeof groupByField.relationTo === 'string'
      ? groupByField.relationTo
      : input.groupBy.field

  return {
    rows,
    xKey: '_x',
    xKind,
    xLabel,
    series,
    scannedDocs,
    truncated,
  }
}
