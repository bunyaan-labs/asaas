[← Back to Feature Guides](../README.md#-feature-guides)

---

# AI Copilot (Experimental)

Integrate AI assistance into your Asaas application with built-in security controls.

> **Note**: The AI Copilot is experimental and may change significantly.

---

## Powered by Bunyaan AI Plugin & MCP

Asaas AI features are built on [`@bunyaan/payload-ai`](https://github.com/bunyaan-labs/payload-ai) with integration to the official [`@payloadcms/plugin-mcp`](https://payloadcms.com/docs/plugins/mcp) for Model Context Protocol support.

**AI Providers supported:**
- [OpenAI](https://openai.com/) (GPT-4, GPT-4o)
- [Anthropic](https://www.anthropic.com/) (Claude)
- [Azure OpenAI](https://azure.microsoft.com/en-us/products/ai-services/openai-service)
- Custom providers via API

---

## What's Included Out-of-the-Box

Asaas includes a comprehensive AI assistant system:

| Feature | Description | Configuration |
|---------|-------------|---------------|
| **AI Copilot Panel** | Embedded admin assistant with streaming | Built-in component |
| **Trust Layer** | Proposal-based mutations with human review | Built-in approval flow |
| **Data Access Policies** | Per-collection read/write/deny controls | Code + Admin config |
| **PII Protection** | Automatic exclusion of sensitive fields | Built-in defaults |
| **Knowledge Base** | Ground AI responses in your content | Register sources |
| **Custom AI Tools** | Define operations AI can perform | `defineAITool()` |
| **Review Queue** | Approve/reject AI-proposed changes | Admin → AI Review Queue |
| **Multi-Provider** | OpenAI, Anthropic, Azure, Custom | Environment + Admin |
| **Voice Input** | Voice transcription for commands | Optional |
| **External Channels** | WhatsApp/Telegram integration | Optional |
| **Undo Window** | Revert recent AI actions | Configurable timeframe |

**To configure:** `plugins.ai: { dataAccess: {...}, trust: {...} }` in `asaasPlugin` config

**To extend:** Register knowledge sources, create custom AI tools, add providers

**To disable:** Set `plugins.ai: false` in `asaasPlugin` config

---

## Security Model: Deny by Default

> **IMPORTANT**: The AI Copilot has NO access to your collections by default. You must explicitly grant access.

The AI follows a **deny-by-default** security model:
- Collections not listed in `dataAccess.collections` have `access: 'none'`
- Sensitive fields are automatically excluded (passwords, tokens, etc.)
- All mutations go through the Trust Layer for human approval
- Admins can further restrict (never elevate) access at runtime

---

## Enabling AI Copilot

### Basic Setup

```typescript
// payload.config.ts
asaasPlugin({
  plugins: {
    ai: true, // Uses defaults (AI enabled, no collection access)
  },
})
```

### With Data Access Configuration

```typescript
asaasPlugin({
  plugins: {
    ai: {
      enabled: true,
      platformName: 'My Clinic Website',
      
      // Grant AI access to specific collections
      dataAccess: {
        collections: {
          posts: { access: 'propose' },      // Can read and propose changes
          services: { access: 'read' },       // Read-only
          orders: { access: 'none' },         // Hidden from AI (default)
        },
        denied: ['api-keys', 'internal-logs'], // Always blocked
      },
    },
  },
})
```

### Environment Variables

```env
# OpenAI (most common)
OPENAI_API_KEY=sk-...

# Or Anthropic
ANTHROPIC_API_KEY=sk-ant-...

# Or Azure OpenAI
AZURE_OPENAI_ENDPOINT=https://your-resource.openai.azure.com
AZURE_OPENAI_KEY=...
AZURE_OPENAI_DEPLOYMENT=gpt-4
```

---

## Data Access Levels

Control what the AI can do with each collection:

| Level | AI Capabilities | Use Case |
|-------|-----------------|----------|
| `'none'` | Hidden from AI (default) | Sensitive data, internal collections |
| `'read'` | Query, analyze, chart, answer questions | Analytics, reporting, lookups |
| `'propose'` | Read + propose create/update/delete | Full AI assistance with human review |

### Configuration Examples

```typescript
dataAccess: {
  collections: {
    // Full AI assistance — read and propose changes
    posts: {
      access: 'propose',
      description: 'Blog posts and articles',  // Helps AI understand context
      maxItemsPerProposal: 20,                  // Limit bulk operations
      allowDelete: false,                       // Block delete proposals
    },

    // Read-only — can query but not modify
    orders: {
      access: 'read',
      description: 'Customer orders and transactions',
      excludeFields: ['customerEmail', 'paymentId'], // Hide sensitive fields
    },

    // Explicitly denied (overrides any other access)
    'api-keys': {
      access: 'none',
    },
  },

  // Globals follow the same pattern
  globals: {
    'site-settings': { access: 'read' },
    'ai-settings': { access: 'none' },  // Already in DEFAULT_DENIED
  },

  // Collections always denied regardless of other settings
  denied: ['api-keys', 'internal-logs', 'audit-trail'],
}
```

### What AI Can Do With Each Access Level

**With `'read'` access:**
- _"Show me all posts published this month"_
- _"Chart orders by status"_
- _"What's our most viewed product?"_
- _"Summarize recent customer feedback"_

**With `'propose'` access (includes read):**
- _"Create a new blog post about our new service"_
- _"Update the product description for SKU-123"_
- _"Mark all draft posts as published"_
- _"Fix typos in the about page"_

All mutations go through the **Trust Layer** — reviewers see field-level diffs, risk scores, and must approve before changes are applied.

---

## Hiding Fields from AI (PII Protection)

### Automatic PII Exclusion

The AI automatically excludes these sensitive fields (`DEFAULT_PII_EXCLUDES`):

| Field | Reason |
|-------|--------|
| `password` | Authentication credential |
| `hash`, `salt` | Password hashing |
| `resetPasswordToken` | Security token |
| `resetPasswordExpiration` | Security timestamp |
| `apiKey`, `enableAPIKey` | API credentials |
| `loginAttempts`, `lockUntil` | Security state |
| `sessions` | Active sessions |

### Add Custom Field Exclusions

Exclude additional fields per collection:

```typescript
dataAccess: {
  collections: {
    users: {
      access: 'read',
      excludeFields: [
        'socialSecurityNumber',  // Custom PII field
        'bankAccountNumber',     // Financial data
        'medicalHistory',        // Health data
        'notes.internal',        // Nested field (dot notation)
      ],
    },
    
    orders: {
      access: 'read',
      excludeFields: [
        'paymentMethodToken',
        'billingAddress.fullAddress',
        'customer.phone',
      ],
    },
  },
}
```

### Field Exclusion Rules

- Exclusions are **merged** with `DEFAULT_PII_EXCLUDES`
- Use **dot notation** for nested fields: `'customer.email'`
- Exclusions apply to both read and write operations
- The AI cannot see, query, or modify excluded fields

---

## Hiding Collections from AI

### Method 1: Don't Grant Access (Default)

Collections not listed have `access: 'none'` automatically:

```typescript
dataAccess: {
  collections: {
    // Only these collections are accessible to AI
    posts: { access: 'propose' },
    services: { access: 'read' },
    // All other collections are hidden by default
  },
}
```

### Method 2: Explicit Denial

For clarity or to override inherited settings:

```typescript
dataAccess: {
  collections: {
    'secret-collection': { access: 'none' },
  },
  
  // Or use the denied array for collections that should NEVER be accessible
  denied: [
    'api-keys',
    'internal-audit-logs',
    'admin-secrets',
    'payment-tokens',
  ],
}
```

### Built-in Denied Collections (`DEFAULT_DENIED`)

These collections are always hidden from AI:

| Collection | Reason |
|------------|--------|
| `ai-settings` | AI configuration itself |
| `ai-change-proposals` | Trust Layer data |
| `ai-channel-links` | Channel authentication |
| `ai-pairing-codes` | Pairing secrets |
| `ai-usage` | Usage tracking |
| `payload-jobs` | System jobs |
| `payload-preferences` | User preferences |
| `payload-migrations` | Database migrations |
| `payload-locked-documents` | Lock state |
| `payment-settings` | Payment configuration |
| `api-keys` | API credentials |
| `payload-mcp-api-keys` | MCP API keys |

---

## Runtime Access Overrides (Admin Panel)

Admins can further restrict AI access at runtime:

1. Go to **Admin → Globals → AI Settings**
2. Navigate to **Data Access Overrides**
3. Lower access levels for specific collections

**Important**: Runtime overrides can only **restrict** access, never **elevate** it beyond code-level ceilings.

```
Code ceiling: 'propose'  →  Admin can set: 'propose', 'read', or 'none'
Code ceiling: 'read'     →  Admin can set: 'read' or 'none'
Code ceiling: 'none'     →  Admin can only set: 'none'
```

---

## Trust Layer & Review Queue

All AI mutations go through the Trust Layer:

### How It Works

1. **AI proposes a change** (create, update, or delete)
2. **System calculates risk level** based on:
   - Number of items affected (bulk threshold)
   - Type of change (delete = high risk)
   - Price changes (above threshold = high risk)
   - Collection sensitivity
3. **Proposal enters Review Queue** with:
   - Field-level diffs
   - Risk score and badge
   - Timeline of events
   - Original requester
4. **Human reviewer** approves or rejects
5. **If approved**, changes are applied
6. **Undo window** allows reverting recent changes

### Trust Configuration

```typescript
trust: {
  // Proposal expires after this many minutes
  proposalTtlMinutes: 60,
  
  // Changes affecting more items are marked high-risk
  bulkThreshold: 5,
  
  // Price changes above this % are high-risk
  priceChangeThresholdPercent: 10,
  
  // High-risk proposals require approval code
  highRiskRequiresCode: true,
  
  // Max risk level for WhatsApp/Telegram approvals
  externalChannelMaxRisk: 'medium',
  
  // Days to keep undo history
  undoWindowDays: 7,
  
  // Max tool execution steps per request
  maxToolSteps: 8,
}
```

### Risk Levels

| Level | Triggers | Approval |
|-------|----------|----------|
| `low` | Simple read, single document update | Auto-approve possible |
| `medium` | Multiple documents, non-critical fields | Standard review |
| `high` | Bulk operations, price changes, deletes | Requires code |
| `critical` | System collections, security-related | Admin only |

### Review Queue UI

Access at **Admin → AI Review Queue** (`/admin/ai-review-queue`):

- View pending proposals
- See field-level diffs (`DiffTable`)
- Check risk badges (`RiskBadge`)
- View proposal timeline (`ProposalTimeline`)
- Approve or reject with comments
- View undo history

---

## Knowledge Base

Ground AI responses in your content. The AI knowledge base powers the Copilot's `searchKnowledge` tool, combining curated Markdown guides with live CMS schema introspection indexed via MiniSearch.

### How Knowledge Ingestion Works

During Payload startup (`onInit`), the AI plugin executes `ingestKnowledge(payload)`:

1. **Collects registered sources** via `registerKnowledgeSource()`
2. **Parses Markdown files** from directory sources, splitting on `## ` headings
3. **Generates synthetic schema entries** for all non-hidden collections and globals
4. **Builds search index** with MiniSearch (fuzzy tolerance 0.2)

### Option A: Markdown Directory Source

Place flat Markdown files in locale subdirectories:

```
docs/ai-knowledge/
├── en/
│   ├── onboarding.md
│   └── shipping-policies.md
└── ar/
    ├── onboarding.md
    └── shipping-policies.md
```

Register the directory in `payload.config.ts`:

```typescript
import path from 'path'
import { buildConfig } from 'payload'
import { asaasPlugin } from '@bunyaan/asaas'
import { registerKnowledgeSource } from '@bunyaan/asaas/ai'

const baseConfig = buildConfig({
  plugins: [asaasPlugin()],
  // ...
})

export default registerKnowledgeSource(baseConfig, {
  id: 'acme-custom-docs',
  label: 'Acme Store Playbooks',
  content: path.resolve(process.cwd(), 'docs/ai-knowledge'),
})
```

### Writing Effective Knowledge Markdown

Structure each file with Level-2 headings—the ingestor splits on `## `:

```markdown
# Fulfillment & Warranty SOP

Brief overview of store fulfillment rules.

## Refund Window & Partial Credits

Admins can issue full or partial refunds from the Orders 
detail screen using RefundActionField. Returns accepted 
within 14 days of delivery.

## Restricted Shipping Zones

Check Shipping Zones before approving express air freight 
overrides for hazardous SKUs.
```

**Best practices:**
- Keep each `## ` section focused on one task (150–400 words)
- Include exact Admin navigation paths (e.g., "Globals → Website Settings → Locales")
- Provide bilingual `ar/` translations when supporting Arabic operators
- Never include API keys, passwords, or private customer data

### Option B: Programmatic Entry Array

For knowledge from external APIs or dynamic business rules:

```typescript
import { registerKnowledgeSource, type KnowledgeEntry } from '@bunyaan/asaas/ai'

const customEntries: KnowledgeEntry[] = [
  {
    id: 'acme:sla:returns',
    heading: 'Returns & Exchange SLA Policy',
    content: 'Customers may request returns within 14 days. Escalate damaged shipments to Refunds.',
    locale: 'en',
    adminPath: '/admin/collections/orders',
    source: 'acme-sla',
  },
]

export default registerKnowledgeSource(baseConfig, {
  id: 'acme-sla-entries',
  label: 'Support SLAs',
  content: customEntries,
})
```

### Option C: Dynamic Database Content

```typescript
import { registerKnowledgeSource } from '@bunyaan/asaas/ai'

// Dynamic knowledge from database
registerKnowledgeSource({
  id: 'product-catalog',
  label: 'Product Catalog',
  content: async (payload) => {
    const products = await payload.find({
      collection: 'products',
      limit: 100,
    })
    return products.docs.map(p => 
      `Product: ${p.title}\nPrice: $${p.price}\nDescription: ${p.description}`
    ).join('\n\n')
  },
})

// FAQ knowledge
registerKnowledgeSource({
  id: 'faqs',
  label: 'Frequently Asked Questions',
  content: async (payload) => {
    const faqs = await payload.find({ collection: 'faqs' })
    return faqs.docs.map(f => `Q: ${f.question}\nA: ${f.answer}`).join('\n\n')
  },
})
```

### Automatic Schema Indexing

The AI automatically indexes every non-hidden Payload collection and global:
- `schema:collection:<slug>` - Collection schemas with field names, types, descriptions
- `schema:global:<slug>` - Global schemas

This means the AI understands your CMS structure without manual configuration. Add `admin.description` to your Payload field configs for better AI context.

### Search Knowledge Programmatically

```typescript
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import { searchKnowledge, ingestKnowledge } from '@bunyaan/asaas/ai'

const payload = await getPayload({ config: configPromise })

// Search indexed documentation + CMS schemas
const hits = await searchKnowledge(payload, { 
  query: 'refund window orders', 
  locale: 'en' 
})

// Rebuild index manually if Markdown files changed at runtime
await ingestKnowledge(payload)
```

### Viewing Knowledge Chunks

Inspect stored knowledge in **Admin → Collections → AI Knowledge Chunks**.

---

## Custom AI Tools

Create tools the AI can execute:

```typescript
import { defineAITool, registerAITools } from '@bunyaan/asaas/ai'

// Define a tool
const checkInventory = defineAITool({
  name: 'checkInventory',
  description: 'Check product stock level by SKU',
  parameters: {
    sku: { type: 'string', required: true, description: 'Product SKU' },
  },
  execute: async ({ sku }, { payload }) => {
    const products = await payload.find({
      collection: 'products',
      where: { sku: { equals: sku } },
      limit: 1,
    })
    if (!products.docs.length) {
      return { error: 'Product not found' }
    }
    return { 
      sku,
      inStock: products.docs[0].inventory > 0,
      quantity: products.docs[0].inventory,
    }
  },
})

// Define another tool
const calculateShipping = defineAITool({
  name: 'calculateShipping',
  description: 'Calculate shipping cost for an order',
  parameters: {
    weight: { type: 'number', required: true },
    destination: { type: 'string', required: true },
  },
  execute: async ({ weight, destination }) => {
    // Your shipping calculation logic
    const cost = weight * 0.5 + (destination === 'international' ? 15 : 5)
    return { cost, currency: 'USD' }
  },
})

// Register tools
registerAITools([checkInventory, calculateShipping])
```

### Register in Config

```typescript
asaasPlugin({
  plugins: {
    ai: {
      tools: [checkInventory, calculateShipping],
    },
  },
})
```

---

## AI Providers

### Built-in Providers

| Provider | Models | Setup |
|----------|--------|-------|
| OpenAI | GPT-4, GPT-4-turbo, GPT-3.5-turbo | `OPENAI_API_KEY` |
| Anthropic | Claude 3 Opus, Sonnet, Haiku | `ANTHROPIC_API_KEY` |
| Azure OpenAI | Various | `AZURE_OPENAI_*` vars |

### Configure in Admin

1. Go to **Admin → Globals → AI Settings**
2. Select provider
3. Choose model
4. Set parameters (temperature, max tokens)

### Custom Provider

```typescript
import type { AIProviderAdapter } from '@bunyaan/payload-ai'

const myProvider: AIProviderAdapter = {
  id: 'my-llm',
  name: 'My Custom LLM',
  
  async chat({ messages, tools, stream }) {
    // Your implementation
    const response = await myLLMAPI.chat({ messages })
    return { content: response.text }
  },
  
  async embed(text: string) {
    // Optional: for knowledge base
    return await myLLMAPI.embed(text)
  },
}

asaasPlugin({
  plugins: {
    ai: {
      providers: [myProvider],
    },
  },
})
```

---

## Voice Input

Enable voice commands in the Copilot:

```typescript
ai: {
  voice: {
    enabled: true,
    maxSeconds: 120,        // Max recording duration
    maxBytes: 10 * 1024 * 1024, // Max file size (10MB)
  },
}
```

Users can click the microphone icon in the Copilot panel to record voice commands.

---

## External Channels (WhatsApp/Telegram)

Allow AI interaction via messaging apps:

```typescript
ai: {
  channels: {
    whatsapp: true,  // or { transport: 'meta-cloud' | 'twilio' }
    telegram: true,
  },
  
  trust: {
    // Limit risk level for external approvals
    externalChannelMaxRisk: 'medium', // 'low' | 'medium' | 'high'
  },
}
```

### Pairing Flow

1. User generates pairing code in Admin
2. User sends code to WhatsApp/Telegram bot
3. Channel is linked to their account
4. User can chat with AI and approve low/medium risk proposals

---

## Access Control

### Who Can Use AI

```typescript
ai: {
  // Default: any authenticated user
  canUseAI: (user) => Boolean(user),
  
  // Restrict to specific roles
  canUseAI: (user) => ['admin', 'editor'].includes(user?.role),
  
  // Check custom permissions
  canUseAI: (user) => user?.permissions?.includes('ai-access'),
}
```

### Who Can Approve Proposals

```typescript
ai: {
  // Default: uses isAdmin
  canApprove: (user, proposal) => isAdmin(user),
  
  // Allow collection-specific approvers
  canApprove: (user, proposal) => {
    if (proposal.targetCollection === 'posts') {
      return user?.role === 'editor' || isAdmin(user)
    }
    return isAdmin(user)
  },
}
```

### Admin Check

```typescript
ai: {
  // Default check
  isAdmin: (user) => user?.role === 'admin',
  
  // Array-based roles
  isAdmin: (user) => user?.roles?.includes('admin'),
  
  // Custom field
  isAdmin: (user) => user?.accessLevel === 'superuser',
}
```

---

## Admin UI Components

### Copilot Panel

```tsx
import { CopilotProvider, CopilotLauncher, CopilotPanel } from '@bunyaan/asaas/ai/client'

// In your admin layout
<CopilotProvider>
  <CopilotLauncher />  {/* Floating button */}
  <CopilotPanel />     {/* Chat panel */}
</CopilotProvider>
```

### Review Queue Components

```tsx
import {
  ProposalCard,
  DiffTable,
  RiskBadge,
  ApprovalBar,
  ProposalTimeline,
} from '@bunyaan/asaas/ai/admin/components'
```

---

## Best Practices

### Security

1. **Start restrictive**: Begin with `access: 'read'` and elevate only when needed
2. **Exclude sensitive fields**: Always exclude PII beyond the defaults
3. **Use denied list**: Explicitly deny internal/sensitive collections
4. **Review proposals**: Don't auto-approve without review
5. **Limit bulk operations**: Set reasonable `maxItemsPerProposal`
6. **Restrict external channels**: Keep `externalChannelMaxRisk` at 'medium' or lower

### Performance

1. **Limit knowledge sources**: Don't overload with too much context
2. **Set scan limits**: Configure `insights.maxScanDocs` appropriately
3. **Cache suggestions**: Use `suggestions.cacheMinutes`

### User Experience

1. **Provide context**: Use `description` on collection policies
2. **Train with knowledge**: Register relevant content sources
3. **Monitor usage**: Track costs in `ai-usage` collection

---

## Collections & Globals Created

| Slug | Purpose |
|------|---------|
| `ai-settings` | Global AI configuration |
| `ai-conversations` | Chat conversation history |
| `ai-messages` | Individual messages |
| `ai-change-proposals` | Trust Layer proposals |
| `ai-channel-links` | WhatsApp/Telegram links |
| `ai-pairing-codes` | Channel pairing codes |
| `ai-knowledge-chunks` | Ingested knowledge |
| `ai-usage` | API usage tracking |

---

## Related

- [Search Guide](./search.md) — Knowledge base search
- [Frontend Editor Guide](./frontend-editor.md) — AI-assisted editing
- [Features & Visibility](./features-visibility.md) — Module configuration

---

[← Back to Feature Guides](../README.md#-feature-guides)
