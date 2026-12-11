# Phase 4b (Charts on the Go) Review

**Reviewed:** 2024-12-07  
**Verdict:** APPROVED

## Summary

The Phase 4b implementation satisfies all requirements from §25.1 of the implementation plan. All 76 tests pass, TypeScript compiles cleanly, and all changes remain uncommitted as requested.

## Checklist Verification

### 1. ChartSpec schema (`src/insights/chartSpec.ts`) ✅

- Correct Zod schema matching spec:
  - `ChartSeries` with key (max 64), label (max 80), format, currency (3-char ISO)
  - `ChartXAxis` with key, label, kind (time/category/number)
  - `ChartMeta` with source (query/domain/model), query, tool, generatedAt, timezone, scannedDocs, truncated
  - `ChartRow` as flexible record
  - `ChartType` enum (line, area, bar, stacked-bar, pie, donut, kpi, table)
  - `ChartSpec` with version: 1, type, title (max 120), x, series (1-6), rows (max 500), meta
  - `ChartQuery`, `BucketType`, `MetricOp` properly defined
- Proper exports in `src/insights/index.ts` and `src/export/index.ts`

### 2. aggregateDocuments service (`src/insights/aggregateDocuments.ts`) ✅

- Calls `assertReadable` via `assertReadable(policyMap, input.collection)` (line ~260)
- Validates fields against `excludeFields` and `DEFAULT_PII_EXCLUDES` via `validateFieldNotExcluded`
- Paged find with `overrideAccess: false` and `req` passed for access control
- Respects `maxScanDocs` limit from `opts.insights.maxScanDocs`
- Proper time bucketing with `@date-fns/tz` using `TZDate`
- Fills empty time buckets via `generateTimeBuckets`
- Limits splits to 6 (rest merged to "Other") with `hasOther` logic
- Resolves relationship labels via `resolveRelationshipLabels` using `useAsTitle`

### 3. buildChartSpec (`src/insights/buildChartSpec.ts`) ✅

- Proper metadata population (source, query, tool, generatedAt, timezone, scannedDocs, truncated)
- Sensible default chart type selection via `inferChartType`:
  - Single row + single series → KPI
  - Time-based → line (or area for multiple series)
  - Category with ≤5 items + single series → pie
  - Category with multiple series → stacked-bar
  - Other category → bar
- `buildInlineChartSpec` correctly sets `source: 'model'`

### 4. core_chartQuery tool (`src/agent/tools/core/chartQuery.ts`) ✅

- Uses `defineAITool` pattern correctly
- Correct input schema matching spec (collection, where, useCurrentListFilter, groupBy, metric, splitBy, range, chartType, title)
- Uses `ctx.read.aggregate` for data retrieval
- Available on `admin` and `mcp` channels via `isAvailable`
- Returns `{ chart: ChartSpec }` via `buildChartSpec`

### 5. core_renderChart tool (`src/agent/tools/core/renderChart.ts`) ✅

- Gated by `insights.allowInlineData` at runtime (returns error if disabled)
- Sets `source: 'model'` via `buildInlineChartSpec`
- Available on `admin` and `mcp` channels

**Note:** The tool uses a dynamic import of `@payload-config` to get plugin options. This is architecturally suboptimal but functionally correct - the gating is enforced server-side before any chart is returned.

### 6. UI Components (`src/admin/components/insights/`) ✅

**ChartCard.tsx:**
- Dynamic recharts import via `next/dynamic` with loading state
- Proper RTL support (direction, axis reversal)
- Locale-aware formatting via `Intl.NumberFormat`
- Accessibility via "Show data" toggle that reveals `ChartDataTable`
- Action buttons: Expand (modal), Refresh, Download CSV, Copy Markdown
- Badge logic: "⚠️ Truncated" when `meta.truncated`, "🤖 AI-computed" when `meta.source === 'model'`

**ChartDataTable.tsx:**
- Tabular view with proper formatting
- Role="table" with aria-label for accessibility
- Locale-aware number and date formatting

**ChartModal.tsx:**
- Expanded view with Escape key close
- Prevents body scroll when open
- Proper ARIA attributes (role="dialog", aria-modal="true")
- Shows badges and generation timestamp

**RechartsWrapper.tsx:**
- Handles all chart types (line, area, bar, stacked-bar, pie, donut, kpi, table)
- Graceful fallback if recharts not installed
- Payload CSS variables for theming
- RTL axis reversal and Y-axis positioning
- Custom tooltip component

### 7. AgentContext update (`src/agent/context.ts`, `types.ts`) ✅

- `ctx.read.aggregate` properly wired calling `aggregateDocuments`
- `SafeReader` interface extended with `aggregate` method signature
- Passes `payload`, `policyMap`, `timezone`, `locale`, `req` to aggregateDocuments

### 8. Barrel exports ✅

- `src/export/index.ts`: ChartSpec schemas and types exported
- `src/export/server.ts`: aggregateDocuments, buildChartSpec, buildInlineChartSpec exported
- `src/export/client.ts`: ChartCard, ChartDataTable, ChartModal, refreshChartAction exported
- `src/admin/components/insights/index.ts`: Component exports
- `src/insights/index.ts`: Schema and refreshChartAction exports
- `package.json`: New exports for ./insights and component paths

### 9. Tests ✅

- `chartSpec.test.ts`: 44 tests covering all schema validations
- `buildChartSpec.test.ts`: 14 tests covering chart type inference and spec building
- `aggregateDocuments.test.ts`: 18 tests covering access control, aggregation operations, time bucketing, splits, truncation
- All 76 tests pass

### 10. No commits made ✅

- All changes are uncommitted (verified via `git status --porcelain`)
- Last commit is "completed phase 4a" from the previous phase

## Additional Verification

- **TypeScript:** `pnpm typecheck` passes with no errors
- **Plugin options:** New `insights` section added to `AIPluginOptions` and `ResolvedAIOptions`
- **refreshChartAction:** Server action properly re-runs aggregation with current user's access
- **Mock aggregate in existing tests:** Updated in fieldDocs.test.ts and resolvePageContext.test.ts

## Minor Observations (Non-blocking)

1. **renderChart payload access pattern:** The tool dynamically imports `@payload-config` to access plugin options. While functional, it would be cleaner to pass allowInlineData through context or extend `isAvailable` to access options. This is a code smell but not a correctness issue.

2. **recharts version:** Uses recharts@2.15.2 (deprecated branch per lockfile warning). The plan mentions this is acceptable since it's the same version used by asaas analytics widgets.
