# Implementation Plan: Phase 4a — Deep Page Awareness

## Summary
Implement the PageContext system that enables the AI to understand the admin page context, hydrate document state, provide field explanations, and highlight fields in the UI. This creates a richer, more context-aware copilot experience.

---

# Implementation Plan

- [ ] 1. **Create the PageContextV2 Zod schema with byte caps and size constants**
      Define the `PageContextV2` schema with all view types, list/form objects, text selection support, and extensions record. Include `MAX_CONTEXT_BYTES` constant and size limits per the spec.
      Files: `plugins/ai/src/pageContext/schema.ts` (new)
      Verify: `pnpm -F @bunyaan/payload-ai typecheck` — no type errors

- [ ] 2. **Implement the fieldDocs service for field documentation**
      Create `explainField(ctx, collection|global, fieldPath)` that returns field type, required flag, validation rules, options (for select), conditional logic, localization info, and admin.description. Query related knowledge chunks.
      Files: `plugins/ai/src/pageContext/fieldDocs.ts` (new)
      Verify: `pnpm -F @bunyaan/payload-ai typecheck` — no type errors

- [ ] 3. **Implement resolvePageContext server hydration service**
      `resolvePageContext(payload, ctx, raw)` that: (1) Zod-parses and truncates to byte cap, (2) redacts using `redactDocument`, (3) hydrates document title/status, collection/global labels, field docs for focusedField/error fields, top 3 knowledge chunks matching adminPath, (4) emits PageBrief (~1.5k tokens).
      Files: `plugins/ai/src/pageContext/resolvePageContext.service.ts` (new)
      Verify: `pnpm -F @bunyaan/payload-ai typecheck` — no type errors

- [ ] 4. **Add pageContext field to AIMessages collection for audit trail**
      Add a `pageContext` JSON field to store the validated snapshot with each message.
      Files: `plugins/ai/src/collections/AIMessages.ts` (modify)
      Verify: `pnpm -F @bunyaan/payload-ai typecheck` — no type errors

- [ ] 5. **Create the PageContextCollector client component**
      Mounted by CopilotProvider, uses Payload UI hooks (useLocale, useDocumentInfo, useForm/useAllFormFields if available, useSelection). Builds PageContextV2 snapshot excluding password fields, upload binaries, and policy excludeFields. Rich text as plain-text excerpt (≤500 chars), arrays/blocks as counts. Debounced on focus changes. Sends only with chat requests.
      Files: `plugins/ai/src/admin/components/page/PageContextCollector.tsx` (new)
      Verify: `pnpm -F @bunyaan/payload-ai typecheck` — no type errors

- [ ] 6. **Create the ExplainModeOverlay component**
      Toggle for "Explain mode" that outlines fields with `#field-<path>` selectors. Clicking a field sends `focusedField` with a templated prompt to the copilot.
      Files: `plugins/ai/src/admin/components/page/ExplainModeOverlay.tsx` (new)
      Verify: `pnpm -F @bunyaan/payload-ai typecheck` — no type errors

- [ ] 7. **Create the FieldHighlighter component**
      Implements `core_highlightField({ path })` behavior: switches to the correct tab, scrolls the field into view, and pulses an outline (RTL-aware). Only allowed on the current page.
      Files: `plugins/ai/src/admin/components/page/FieldHighlighter.tsx` (new)
      Verify: `pnpm -F @bunyaan/payload-ai typecheck` — no type errors

- [ ] 8. **Create the PageContextChip component**
      Shows a summary chip in the Copilot UI indicating current page context (collection, document title, view mode).
      Files: `plugins/ai/src/admin/components/page/PageContextChip.tsx` (new)
      Verify: `pnpm -F @bunyaan/payload-ai typecheck` — no type errors

- [ ] 9. **Create useCopilotPageContext hook for custom views**
      Hook that allows custom views to publish their own context into PageContextV2.extensions. No-op when AI plugin not mounted. Export from `@bunyaan/payload-ai/client`.
      Files: `plugins/ai/src/admin/hooks/useCopilotPageContext.ts` (new)
      Verify: `pnpm -F @bunyaan/payload-ai typecheck` — no type errors

- [ ] 10. **Integrate PageContextCollector into CopilotProvider**
       Mount PageContextCollector inside CopilotProvider. Update PageContext interface to match PageContextV2 structure. Wire the snapshot to chat requests.
       Files: `plugins/ai/src/admin/components/CopilotProvider.tsx` (modify)
       Verify: `pnpm -F @bunyaan/payload-ai typecheck` — no type errors

- [ ] 11. **Implement core_getPageContext tool**
       Read-only tool that returns the full hydrated PageBrief for the current page.
       Files: `plugins/ai/src/agent/tools/core/getPageContext.ts` (new)
       Verify: `pnpm -F @bunyaan/payload-ai typecheck` — no type errors

- [ ] 12. **Implement core_explainField tool**
       Read-only tool that returns field documentation: type, required, validation, options, conditional logic, localization, admin.description, related knowledge.
       Files: `plugins/ai/src/agent/tools/core/explainField.ts` (new)
       Verify: `pnpm -F @bunyaan/payload-ai typecheck` — no type errors

- [ ] 13. **Implement core_highlightField tool**
       UI tool that calls the FieldHighlighter component to highlight a field on the current page.
       Files: `plugins/ai/src/agent/tools/core/highlightField.ts` (new)
       Verify: `pnpm -F @bunyaan/payload-ai typecheck` — no type errors

- [ ] 14. **Register new tools in core/index.ts**
       Add getPageContext, explainField, and highlightField to the coreTools array.
       Files: `plugins/ai/src/agent/tools/core/index.ts` (modify)
       Verify: `pnpm -F @bunyaan/payload-ai typecheck` — no type errors

- [ ] 15. **Update AgentContext to include hydrated PageBrief**
       Add `pageBrief?: string` to AgentContext. Update createAgentContext to call resolvePageContext when pageContext is provided.
       Files: `plugins/ai/src/agent/context.ts` (modify)
       Verify: `pnpm -F @bunyaan/payload-ai typecheck` — no type errors

- [ ] 16. **Update systemPrompt.ts with Section 5 (Page Context)**
       Add Section 5 that uses the hydrated PageBrief (~1.5k tokens). Include the example format from spec. Add rule for `core_suggestActions`. Add dirty-fields awareness warning.
       Files: `plugins/ai/src/agent/systemPrompt.ts` (modify)
       Verify: `pnpm -F @bunyaan/payload-ai typecheck` — no type errors

- [ ] 17. **Create barrel export for pageContext module**
       Export all pageContext modules: schema, fieldDocs, resolvePageContext.
       Files: `plugins/ai/src/pageContext/index.ts` (new)
       Verify: `pnpm -F @bunyaan/payload-ai typecheck` — no type errors

- [ ] 18. **Update client exports with new components and hook**
       Add useCopilotPageContext, PageContextCollector, ExplainModeOverlay, FieldHighlighter, PageContextChip exports.
       Files: `plugins/ai/src/export/client.ts` (modify)
       Verify: `pnpm -F @bunyaan/payload-ai typecheck` — no type errors

- [ ] 19. **Add package.json exports for new components**
       Add subpath exports for the new page-related components.
       Files: `plugins/ai/package.json` (modify)
       Verify: `pnpm -F @bunyaan/payload-ai typecheck` — no type errors

- [ ] 20. **Create pageContext schema tests**
       Test PageContextV2 validation, byte cap enforcement, truncation behavior.
       Files: `plugins/ai/src/pageContext/__tests__/schema.test.ts` (new)
       Verify: `pnpm -F @bunyaan/payload-ai test` — schema tests pass

- [ ] 21. **Create resolvePageContext tests**
       Test hydration, redaction (verify excluded/PII fields never reach prompt), truncation (context > maxContextBytes truncated not rejected).
       Files: `plugins/ai/src/pageContext/__tests__/resolvePageContext.test.ts` (new)
       Verify: `pnpm -F @bunyaan/payload-ai test` — resolvePageContext tests pass

- [ ] 22. **Create fieldDocs tests**
       Test field explanation generation for various field types.
       Files: `plugins/ai/src/pageContext/__tests__/fieldDocs.test.ts` (new)
       Verify: `pnpm -F @bunyaan/payload-ai test` — fieldDocs tests pass

---

## Digest

### New Files

| File | Purpose | Verification |
|------|---------|--------------|
| `plugins/ai/src/pageContext/schema.ts` | PageContextV2 Zod schema with byte caps | typecheck |
| `plugins/ai/src/pageContext/fieldDocs.ts` | `explainField()` service | typecheck |
| `plugins/ai/src/pageContext/resolvePageContext.service.ts` | Server hydration → PageBrief | typecheck |
| `plugins/ai/src/pageContext/index.ts` | Barrel export | typecheck |
| `plugins/ai/src/admin/components/page/PageContextCollector.tsx` | Client-side context collection | typecheck |
| `plugins/ai/src/admin/components/page/ExplainModeOverlay.tsx` | Explain mode toggle + field outlining | typecheck |
| `plugins/ai/src/admin/components/page/FieldHighlighter.tsx` | Field highlight/scroll/pulse | typecheck |
| `plugins/ai/src/admin/components/page/PageContextChip.tsx` | Context summary chip in Copilot UI | typecheck |
| `plugins/ai/src/admin/hooks/useCopilotPageContext.ts` | Custom view context hook | typecheck |
| `plugins/ai/src/agent/tools/core/getPageContext.ts` | core_getPageContext tool | typecheck |
| `plugins/ai/src/agent/tools/core/explainField.ts` | core_explainField tool | typecheck |
| `plugins/ai/src/agent/tools/core/highlightField.ts` | core_highlightField tool | typecheck |
| `plugins/ai/src/pageContext/__tests__/schema.test.ts` | Schema validation tests | test |
| `plugins/ai/src/pageContext/__tests__/resolvePageContext.test.ts` | Hydration/redaction tests | test |
| `plugins/ai/src/pageContext/__tests__/fieldDocs.test.ts` | Field docs tests | test |

### Modified Files

| File | Block to Change | Verification |
|------|-----------------|--------------|
| `plugins/ai/src/collections/AIMessages.ts` | Add `pageContext` JSON field after `metadata` field (line ~38) | typecheck |
| `plugins/ai/src/admin/components/CopilotProvider.tsx` | Replace `PageContext` interface (lines 14-25) with PageContextV2-compatible structure; mount PageContextCollector in provider JSX (line 97) | typecheck |
| `plugins/ai/src/agent/tools/core/index.ts` | Add imports and entries for getPageContext, explainField, highlightField (lines 1-35) | typecheck |
| `plugins/ai/src/agent/context.ts` | Add `pageBrief?: string` to AgentContext interface (line 24); call resolvePageContext in createAgentContext (line 70) | typecheck |
| `plugins/ai/src/agent/systemPrompt.ts` | Add Section 5 (Page Context) with PageBrief after Section 4 (line ~115); add dirty-fields rule; add core_suggestActions rule | typecheck |
| `plugins/ai/src/export/client.ts` | Add exports for useCopilotPageContext, page components (lines 5-10) | typecheck |
| `plugins/ai/package.json` | Add subpath exports for new page components (exports section, ~lines 50-70) | typecheck |

### Key Patterns to Follow

| Pattern | Reference File |
|---------|----------------|
| `defineAITool` structure | `plugins/ai/src/agent/tools/core/navigateTo.ts` |
| Client component with 'use client' | `plugins/ai/src/admin/components/CopilotProvider.tsx` |
| Server service with 'only-server' | `plugins/ai/src/agent/systemPrompt.ts` |
| Redaction via `redactDocument` | `plugins/ai/src/access/redact.ts` |
| Schema summary via `buildSchemaSummary` | `plugins/ai/src/access/schemaSummary.ts` |
| Knowledge search via `searchKnowledge` | `plugins/ai/src/knowledge/retrieve.service.ts` |
| Tool registration in core/index.ts | `plugins/ai/src/agent/tools/core/index.ts` |

### Build & Test Commands

| Command | Purpose |
|---------|---------|
| `pnpm -F @bunyaan/payload-ai typecheck` | TypeScript compilation check |
| `pnpm -F @bunyaan/payload-ai test` | Run unit tests |
| `pnpm -F @bunyaan/payload-ai lint` | Lint check |

### Dependencies

Items 1-4 are independent (schema, services, collection field).
Item 5 (PageContextCollector) depends on item 1 (schema).
Items 6-8 (UI components) depend on item 5.
Item 9 (hook) depends on item 1 (schema).
Item 10 (CopilotProvider integration) depends on items 5, 9.
Items 11-13 (tools) depend on items 2, 3.
Item 14 (tool registration) depends on items 11-13.
Items 15-16 (context/prompt updates) depend on item 3.
Items 17-19 (exports) depend on all implementation items.
Items 20-22 (tests) depend on items 1-3.
