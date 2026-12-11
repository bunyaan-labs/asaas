# @bunyaan/payload-ai

> **EXPERIMENTAL — NOT FOR PRODUCTION USE (`v0.0.1`)**
>
> This plugin is under active development and is **not recommended for production environments**.
> APIs, data structures, and behavior may change without notice between versions.
>
> **Use at your own risk.** No guarantees are provided regarding stability, security, or data integrity.

---

AI-first runtime plugin for **Payload CMS 3.x** and **Next.js 16** — embedded AI Copilot, human-in-the-loop Trust Layer, data-access policies, BYOM (Bring Your Own Model) providers, scheduled tasks, voice input, and external messaging channels.

---

## Features

- **AI Copilot**: Embedded admin panel assistant (`CopilotProvider`, `CopilotLauncher`, `CopilotPanel`) with streaming responses and tool execution.
- **Trust Layer & Review Queue**: Propose mutations rather than mutating blindly; reviewers inspect field-level diffs (`DiffTable`), risk levels (`RiskBadge`), timelines (`ProposalTimeline`), and approve/reject/apply changes (`AIReviewQueueView`).
- **Scoped Data Access Policies**: Enforce per-collection and per-global ceilings (`'none' | 'read' | 'propose'`), PII field exclusions (`DEFAULT_PII_EXCLUDES`), `DEFAULT_DENIED` safeguards, and bulk item limits (`AIDataAccessView`).
- **Custom Tools & Knowledge Base**: Author type-safe agent tools with `defineAITool` / `registerAITools` and ground responses via `registerKnowledgeSource`, `ingestKnowledge`, and `searchKnowledge`.
- **Voice, Channels & MCP Integration**: Optional WhatsApp/Telegram linking, voice transcription settings, scheduled job automation, and Model Context Protocol options via `buildMcpPluginOptions`.

---

## Installation

```bash
pnpm add @bunyaan/payload-ai
# or
npm install @bunyaan/payload-ai
```

### Peer Dependencies

- `payload@^3.93.0`, `@payloadcms/ui@^3.93.0`, `next@^16.4.2`, `react@^19.3.1`, `react-dom@^19.3.1`

---

## Quick Start & Configuration

Register `aiPlugin` in `src/payload.config.ts`:

```typescript
import { buildConfig } from 'payload'
import { aiPlugin } from '@bunyaan/payload-ai'

export default buildConfig({
  plugins: [
    aiPlugin({
      enabled: true,
      platformName: 'My Payload CMS Platform',
      usersCollection: 'users',
      isAdmin: (user: any) => user?.role === 'admin',
      canUseAI: (user: any) => Boolean(user),
      dataAccess: {
        collections: {
          posts: { access: 'propose', maxItemsPerProposal: 20 },
          orders: { access: 'read', excludeFields: ['customerEmail'] },
        },
        denied: ['api-keys'],
      },
      trust: {
        proposalTtlMinutes: 60,
        bulkThreshold: 5,
        priceChangeThresholdPercent: 10,
        highRiskRequiresCode: true,
        externalChannelMaxRisk: 'medium',
        undoWindowDays: 7,
      },
    }),
  ],
})
```

---

## Granting AI Access to Your Collections (IMPORTANT)

> **The AI Copilot is unaware of your collections by default.** You must explicitly grant access via `dataAccess.collections` for the AI to query or propose changes.

The plugin follows a **deny-by-default** security model — collections not listed have `access: 'none'` (hidden from AI).

### Access Levels

| Level       | AI Capabilities                                     | Use Case                                |
| ----------- | --------------------------------------------------- | --------------------------------------- |
| `'none'`    | Hidden from AI (default)                            | Sensitive internal collections          |
| `'read'`    | Query documents, generate charts, answer questions  | Analytics, reporting, read-only lookups |
| `'propose'` | Read + propose create/update/delete via Trust Layer | Full AI assistance with human review    |

### Configuration Options

```typescript
aiPlugin({
  dataAccess: {
    collections: {
      // Full AI assistance — can query and propose changes
      posts: {
        access: 'propose',
        description: 'Blog posts and articles', // Helps AI understand context
        maxItemsPerProposal: 20, // Limit bulk operations
        allowDelete: false, // Block delete proposals (default)
      },

      // Read-only — can query but not modify
      orders: {
        access: 'read',
        description: 'Customer orders and transactions',
        excludeFields: ['customerEmail', 'paymentId'], // Hide sensitive fields from AI
      },

      // Custom collections must be explicitly granted access
      courses: {
        access: 'propose',
        description: 'Course catalog with pricing and enrollment',
        maxItemsPerProposal: 10,
      },
    },

    // Globals follow the same pattern (minus bulk/delete options)
    globals: {
      'site-settings': { access: 'read' },
    },

    // Explicitly deny collections (overrides any other access)
    denied: ['api-keys', 'internal-logs'],
  },
})
```

### What the AI Can Do With Access

**With `'read'` access:**

- _"Show me all posts published this month"_
- _"Chart orders by status"_
- _"What's our most viewed product?"_

**With `'propose'` access (includes read):**

- _"Create a new blog post about AI"_
- _"Update the product description for SKU-123"_
- _"Mark all draft posts as published"_

All mutations go through the **Trust Layer** — reviewers see field-level diffs, risk scores, and must approve before changes are applied.

### Built-in PII Protection

The AI automatically excludes sensitive fields via `DEFAULT_PII_EXCLUDES`:

- `password`, `hash`, `salt`
- `resetPasswordToken`, `resetPasswordExpiration`
- `apiKey`, `enableAPIKey`
- `loginAttempts`, `lockUntil`, `sessions`

Your `excludeFields` are merged with these defaults.

### Runtime Overrides

Admins can further restrict (but never elevate) access at runtime via **Globals → AI Settings → Data Access Overrides**. Code-level ceilings are always enforced.

---

### `AIPluginOptions` Summary

| Option                                | Type                  | Description                                                                                                                                                                    |
| :------------------------------------ | :-------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `enabled`                             | `boolean`             | Master toggle for enabling/disabling the plugin                                                                                                                                |
| `platformName`                        | `string`              | Platform name injected into the agent system prompt (`@default 'this Payload CMS platform'`)                                                                                   |
| `usersCollection`                     | `string`              | Auth users collection slug (`@default 'users'`)                                                                                                                                |
| `isAdmin` / `canUseAI` / `canApprove` | `Function`            | Access predicates controlling AI settings, Copilot usage, and proposal approval                                                                                                |
| `dataAccess`                          | `object`              | Per-collection/global `CollectionAccessPolicy` (`'none' \| 'read' \| 'propose'`) and `denied` slugs                                                                            |
| `providers`                           | `AIProviderAdapter[]` | Custom or BYOM model adapters                                                                                                                                                  |
| `tools`                               | `AIToolDefinition[]`  | Additional agent tools created via `defineAITool()`                                                                                                                            |
| `trust`                               | `object`              | Approval thresholds (`proposalTtlMinutes`, `bulkThreshold`, `priceChangeThresholdPercent`, `highRiskRequiresCode`, `externalChannelMaxRisk`, `undoWindowDays`, `maxToolSteps`) |
| `scheduling`                          | `object`              | Job queue name, horizon bounds, reminder settings, and `autoRun` cron toggle                                                                                                   |
| `channels`                            | `object`              | External channel configuration (`whatsapp`, `telegram`)                                                                                                                        |
| `voice`                               | `object`              | Voice input toggles and duration/size limits (`enabled`, `maxSeconds`, `maxBytes`)                                                                                             |
| `knowledge`                           | `object`              | Static or custom knowledge sources (`registerKnowledgeSource`)                                                                                                                 |
| `admin`                               | `object`              | Admin group label, launcher toggle, review queue toggle, and `userFields` modifier                                                                                             |

---

## Collections, Globals & Admin UI

### Injected Collections & Globals

- **Global**: `ai-settings` (runtime provider, channel, voice, and policy overrides)
- **Collections**: `ai-conversations`, `ai-messages`, `ai-change-proposals`, `ai-channel-links`, `ai-pairing-codes`, `ai-knowledge-chunks`, `ai-usage`

### Subpath Exports & Admin Components

| Export Path                              | Contents                                                                                                                                                                                                                                                                                                    |
| :--------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@bunyaan/payload-ai`                    | `aiPlugin`, `getAIPluginOptions`, `DEFAULT_DENIED`, `DEFAULT_PII_EXCLUDES`, `buildMcpPluginOptions`, `defineAITool`, `registerAITools`, `getRegisteredTools`, `createAgentContext`, `coreTools`, `registerKnowledgeSource`, `searchKnowledge`, `ingestKnowledge`, `PROPOSAL_STATES`, and Trust/Access types |
| `@bunyaan/payload-ai/client`             | Client Copilot context and interactive UI hooks/components                                                                                                                                                                                                                                                  |
| `@bunyaan/payload-ai/server`             | Server-only Trust Layer and proposal execution services                                                                                                                                                                                                                                                     |
| `@bunyaan/payload-ai/admin`              | Combined Admin views and UI components                                                                                                                                                                                                                                                                      |
| `@bunyaan/payload-ai/admin/views/*`      | `AIReviewQueueView`, `AIDataAccessView`                                                                                                                                                                                                                                                                     |
| `@bunyaan/payload-ai/admin/components/*` | `CopilotProvider`, `CopilotLauncher`, `CopilotPanel`, `ProposalCard`, `DiffTable`, `RiskBadge`, `ApprovalBar`, `ProviderTestButton`, `ProposalTimeline`, `InlineProposalActions`, `ProposalReviewBanner`                                                                                                    |
| `@bunyaan/payload-ai/testing`            | Testing helpers and fixtures                                                                                                                                                                                                                                                                                |

---

## Documentation

- 📖 **[AI Copilot Integration Guide](../../packages/create-asaas-app/template/docs/7.0-ai-copilot-integration.md)** — Full usage guide with configuration, features, and troubleshooting
- 📚 **[AI Knowledge Base Guide](../../packages/create-asaas-app/template/docs/7.1-ai-knowledge-base.md)** — Knowledge ingestion and custom context
- 📋 **[TODO.md](./TODO.md)** — Remaining work, open decisions, and QA checkpoints
- 🗺️ **[Implementation Plan](./plans/ai-first-implementation-plan.md)** — Detailed technical specifications

---

## License

MIT © [Bunyaan](https://github.com/bunyaan)
