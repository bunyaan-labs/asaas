[← Back to Feature Guides](../README.md#-feature-guides)

---

# AI Copilot (Experimental)

Integrate AI assistance into your Asaas application.

> **Note**: The AI Copilot is experimental and may change significantly.

## What's Included Out-of-the-Box

Asaas includes an AI assistant system for content and operations:

| Feature | Description | Configuration |
|---------|-------------|---------------|
| **Content Generation** | Generate descriptions, summaries, translations | Use `generate()` API |
| **Knowledge Base** | AI learns from your content | Register sources |
| **Knowledge Search** | Query your content semantically | `searchKnowledge()` |
| **Custom AI Tools** | Define operations AI can perform | `defineAITool()` |
| **Trust Layer** | Proposal system for dangerous operations | Built-in approval flow |
| **Undo Window** | Revert recent AI actions | Admin → AI Settings |
| **Permission Levels** | Read-only, Suggest, Write per collection | Admin → AI Settings |
| **Admin Panel** | Copilot panel for editors | Automatic integration |
| **Review Queue** | Approve/reject AI-proposed changes | Admin → AI Review Queue |
| **Multi-Provider** | OpenAI, Anthropic, Azure, Custom | Environment + Admin |

**To configure:** Admin → Globals → AI Settings (provider, model, permissions)

**To extend:** Register knowledge sources, create custom AI tools

**To disable:** Set `plugins.ai: false` in `asaasPlugin` config

## Overview

The AI Copilot provides:
- Content assistance for editors
- Knowledge base search
- Custom AI tools
- Trust layer for safe operations

## Enable AI Copilot

```typescript
// payload.config.ts
asaasPlugin({
  plugins: {
    ai: true,
  },
})
```

## Configuration

Set up AI provider in environment:

```env
# OpenAI
OPENAI_API_KEY=sk-...

# Or Anthropic
ANTHROPIC_API_KEY=sk-ant-...

# Or Azure OpenAI
AZURE_OPENAI_ENDPOINT=https://...
AZURE_OPENAI_KEY=...
```

Configure provider in admin:
1. Go to `/admin` → **Globals** → **AI Settings**
2. Select provider
3. Configure model and parameters

## Knowledge Base

### Register Knowledge Source

Help the AI understand your content:

```typescript
import { registerKnowledgeSource } from '@bunyaan/asaas/ai'

registerKnowledgeSource({
  id: 'product-catalog',
  label: 'Product Catalog',
  content: async () => {
    const products = await payload.find({
      collection: 'products',
      limit: 100,
    })
    return products.docs.map(p => `${p.title}: ${p.description}`)
  },
})
```

### Search Knowledge

```typescript
import { searchKnowledge } from '@bunyaan/asaas/ai'

const results = await searchKnowledge('shipping policy')
```

## Copilot Panel

The AI assistant appears in the admin panel:

```tsx
import { CopilotPanel, CopilotLauncher } from '@bunyaan/asaas/ai/client'

// Add to admin layout
<CopilotLauncher />

// Full panel
<CopilotPanel />
```

## Custom AI Tools

Create tools the AI can use:

```typescript
import { defineAITool } from '@bunyaan/asaas/ai'

const checkInventory = defineAITool({
  name: 'checkInventory',
  description: 'Check product stock level',
  parameters: {
    productId: { type: 'string', required: true },
  },
  execute: async ({ productId }) => {
    const product = await payload.findByID({
      collection: 'products',
      id: productId,
    })
    return { stock: product.inventory }
  },
})
```

Register tools in config:

```typescript
asaasPlugin({
  plugins: {
    ai: {
      tools: [checkInventory],
    },
  },
})
```

## Trust Layer

The AI operates within safety constraints:

### Proposal System

Dangerous operations require approval:

```
AI: "I'd like to delete the outdated products."
Admin: [Approve] [Reject]
```

### Undo Window

Recent AI actions can be reverted:

1. Go to AI Settings → Review Queue
2. See recent AI actions
3. Click "Undo" if needed

### Permission Levels

| Level | AI Can Do |
|-------|-----------|
| Read-only | Query data, answer questions |
| Suggest | Propose changes for approval |
| Write | Make changes directly |

Configure per-collection in AI Settings.

## Content Assistance

Editors can use AI for:

### Generate Content

```tsx
'use client'
import { useAIAssist } from '@bunyaan/asaas/ai/client'

function ContentEditor() {
  const { generate, isLoading } = useAIAssist()
  
  const handleGenerate = async () => {
    const content = await generate({
      prompt: 'Write a product description for...',
      type: 'product-description',
    })
  }
}
```

### Translate Content

```typescript
const translation = await generate({
  prompt: 'Translate to Arabic',
  content: englishContent,
  type: 'translation',
})
```

### Summarize

```typescript
const summary = await generate({
  prompt: 'Summarize this article',
  content: longArticle,
  type: 'summary',
})
```

## Admin Review Queue

Manage AI-generated content:

```
/admin → AI Review Queue
```

- Review pending proposals
- Approve or reject changes
- View AI action history
- Configure auto-approval rules

## Model Configuration

### Available Providers

| Provider | Models |
|----------|--------|
| OpenAI | GPT-4, GPT-3.5-turbo |
| Anthropic | Claude 3 |
| Azure OpenAI | Various |
| Custom | Self-hosted |

### Configure in Admin

1. AI Settings → Model Configuration
2. Set temperature, max tokens
3. Configure rate limits

## MCP Integration

For advanced integrations:

```typescript
import { buildMcpPluginOptions } from '@bunyaan/asaas/ai'

const mcpConfig = buildMcpPluginOptions({
  servers: ['custom-mcp-server'],
})
```

## Best Practices

1. **Review AI outputs**: Don't auto-approve sensitive content
2. **Limit scope**: Start with read-only, expand carefully
3. **Train with knowledge**: Register relevant content sources
4. **Monitor usage**: Track API costs and usage
5. **Keep humans in loop**: Use proposal system for important changes

## Limitations

- Experimental feature, API may change
- Requires external AI provider
- API costs apply
- May generate inaccurate content

## Related

- [Search Guide](./search.md) — Knowledge base search
- [Frontend Editor Guide](./frontend-editor.md) — AI-assisted editing

---

[← Back to Feature Guides](../README.md#-feature-guides)
