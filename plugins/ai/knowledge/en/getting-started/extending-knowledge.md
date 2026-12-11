# Extending the Knowledge Base

Add custom documentation that the AI learns from and uses to answer questions better.

## Overview

The knowledge base is extensible — developers can add their own markdown files that get indexed and searched automatically.

### Two Integration Approaches

1. **Direct Integration** — Add markdown files directly to the plugin (standalone projects)
2. **Asaas Plugin Integration** — Use Asaas plugin's extension system (Asaas-based projects)

## Direct Integration (Standalone Plugin)

For projects using the Payload AI plugin directly:

### File Structure

```
your-project/
└── node_modules/
    └── @bunyaan/payload-ai/
        └── knowledge/
            ├── en/
            │   ├── getting-started/
            │   ├── features/
            │   ├── custom-features/        ← Add here
            │   │   └── your-feature.md
            │   └── admin-panel/
            └── ar/
                ├── getting-started/
                ├── features/
                └── admin-panel/
```

### Adding Custom Files

**Method 1: Fork & Modify**
1. Fork the @bunyaan/payload-ai repository
2. Add markdown files to `plugins/ai/knowledge/`
3. Push to your fork
4. Use your fork in package.json

**Method 2: Create External Package**
1. Create a separate knowledge package
2. Configure plugin to load external sources
3. See "Registering Custom Sources" below

### Registering Custom Sources

In your Payload config:

```typescript
import { aiPlugin } from '@bunyaan/payload-ai'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const __dirname = dirname(fileURLToPath(import.meta.url))

export default buildConfig({
  plugins: [
    aiPlugin({
      knowledgeSources: [
        {
          id: 'custom-docs',
          content: join(__dirname, '../docs/ai-knowledge'),
          // Reads markdown files from your custom directory
        },
      ],
    }),
  ],
})
```

## Asaas Plugin Integration

For projects using the Asaas plugin:

### Using Asaas Extension System

Asaas provides an extension mechanism for custom knowledge:

```typescript
import { asaasPlugin } from '@bunyaan/asaas'

export default buildConfig({
  plugins: [
    asaasPlugin({
      aiKnowledgeSources: [
        {
          id: 'my-custom-features',
          path: './docs/ai-knowledge',
          // Automatically loaded into Asaas AI
        },
      ],
    }),
  ],
})
```

### File Structure in Asaas Projects

```
your-asaas-project/
├── docs/
│   └── ai-knowledge/
│       ├── en/
│       │   ├── features/
│       │   │   └── my-feature.md
│       │   └── admin-panel/
│       │       └── custom-settings.md
│       └── ar/
│           ├── features/
│           └── admin-panel/
```

### Asaas Knowledge Hooks

Extend knowledge generation at runtime:

```typescript
asaasPlugin({
  hooks: {
    onAIKnowledgeIngest: async (sources) => {
      // Add custom knowledge sources dynamically
      sources.push({
        id: 'dynamic-docs',
        content: await fetchDocsFromCMS(),
      })
      return sources
    },
  },
})
```

## Writing Knowledge Files

### File Format

Create markdown files with this structure:

```markdown
# Feature Name

Brief intro paragraph.

## Section 1

Explanation of section 1. Keep it concise and clear.

## Section 2

Explanation of section 2. Include examples where helpful.

### Subsection

If needed, add subsections for deeper detail.
```

### Best Practices

1. **Use Clear Headings** — Each `## ` section becomes searchable
2. **Keep It Concise** — The AI learns better from focused content
3. **Include Paths** — When mentioning locations, use admin paths
4. **Add Examples** — Show how to use your feature
5. **Link Relations** — Explain how your feature relates to others
6. **Assume Context** — Users may ask the AI anything

### Example: Custom Feature Documentation

```markdown
# Custom Shipping Provider

Integrate a custom shipping provider with Asaas.

## Overview

This feature allows shipping calculations from custom providers.

## Configuration

Configure in `/admin/globals/shipping-settings`:
1. Click "Add Provider"
2. Select "Custom Provider"
3. Enter API credentials
4. Save

## Using Custom Provider

1. Create a shipping zone
2. In zone settings, select custom provider
3. Configure rates and rules
4. Save

## API Integration

Your API receives:
- Origin postal code
- Destination postal code
- Package weight
- Package dimensions

Return:
- Estimated delivery days
- Shipping cost
- Tracking number format
```

## File Organization

### Recommended Structure

```
knowledge/
├── en/
│   ├── getting-started/       # Basic concepts
│   │   ├── overview.md
│   │   └── quickstart.md
│   ├── features/              # Feature documentation
│   │   ├── feature-name.md
│   │   └── another-feature.md
│   ├── admin-panel/           # Admin interface
│   │   └── custom-settings.md
│   ├── api/                   # API documentation (if applicable)
│   │   ├── endpoints.md
│   │   └── authentication.md
│   └── troubleshooting/       # Common issues
│       └── faq.md
└── ar/                        # Arabic translations
    └── [mirror en structure]
```

### What Goes Where

- **getting-started/** — Onboarding, setup, basic use
- **features/** — How features work, use cases
- **admin-panel/** — Admin interface, settings locations
- **api/** — REST/GraphQL endpoints, authentication
- **troubleshooting/** — Common problems, solutions

## Translations

### Supporting Multiple Languages

Create the same files in different locales:

```
knowledge/
├── en/
│   ├── features/
│   │   └── my-feature.md      # English version
│   └── api/
│       └── auth.md
└── ar/
    ├── features/
    │   └── my-feature.md      # Arabic translation
    └── api/
        └── auth.md
```

### Translation Guidelines

- Keep structure identical
- Use same heading levels
- Maintain field names (don't translate code examples)
- Translate user-facing text

## Testing Your Knowledge

### Local Testing

1. Add your markdown files to the knowledge directory
2. Restart the dev server
3. Open AI copilot
4. Ask questions about your feature
5. Verify it returns correct documentation

### Example Test Questions

```
User: "How do I configure my custom feature?"
Expected: AI returns your custom feature documentation

User: "What is [feature name]?"
Expected: AI explains your feature

User: "Where do I find [setting]?"
Expected: AI provides admin path from your docs
```

### Debugging

If the AI doesn't find your documentation:

1. **Check file location** — Is it in the right directory?
2. **Check format** — Are headings using `## `?
3. **Check language** — Is file in correct locale subfolder?
4. **Restart server** — Knowledge index needs rebuild
5. **Check console** — Look for ingestion errors

## Publishing Your Knowledge

### For npm Packages

If you create a standalone knowledge package:

```json
{
  "name": "@mycompany/payload-ai-knowledge-custom",
  "version": "1.0.0",
  "files": [
    "knowledge/"
  ]
}
```

Users install:
```bash
npm install @mycompany/payload-ai-knowledge-custom
```

And configure:
```typescript
aiPlugin({
  knowledgeSources: [
    {
      id: 'custom-knowledge',
      content: '@mycompany/payload-ai-knowledge-custom/knowledge',
    },
  ],
})
```

### For GitHub/GitLab

1. Create repo with `knowledge/` directory
2. Tag releases
3. Document in README how to integrate
4. Users clone and reference locally

## Advanced: Programmatic Knowledge

Generate knowledge dynamically from your system:

```typescript
const knowledgeSources = [
  {
    id: 'dynamic-collections',
    content: generateCollectionDocs(payload.config.collections),
  },
]

function generateCollectionDocs(collections) {
  return collections.map(col => ({
    id: `collection:${col.slug}`,
    heading: col.labels?.singular || col.slug,
    content: `Collection: ${col.slug}\nFields: ${col.fields.map(f => f.name).join(', ')}`,
    adminPath: `/admin/collections/${col.slug}`,
    source: 'dynamic',
  }))
}
```

## Example: Complete Custom Feature

See this directory structure for a complete example:

**File:** `knowledge/en/features/custom-payment-gateway.md`

```markdown
# Custom Payment Gateway Integration

Enable custom payment gateway support in e-commerce.

## Overview

Integrate any payment provider using the custom gateway adapter.

## Configuration

**Location:** `/admin/globals/payment-settings`

1. Navigate to Payment Settings
2. Click "Add Gateway"
3. Select "Custom Provider"
4. Enter configuration:
   - Gateway name
   - API key
   - API secret
   - Webhook URL
5. Save

## Testing Integration

Use the test button in payment settings to validate credentials.

## Processing Payments

Payments automatically route through custom gateway:
- Customer checks out
- Asaas routes to custom gateway
- Gateway processes payment
- Webhook notifies Asaas of result

## Refunds & Disputes

Handle refunds in custom gateway dashboard, or:
1. Go to Orders → Select order
2. Click "Process Refund"
3. Refund routes through custom gateway

## Webhook Configuration

Your gateway must support webhooks:
- **URL:** `{yoursite}/api/webhooks/payment-gateway`
- **Events:** payment.success, payment.failed, refund.completed
- Asaas handles validation and updates
```

## Getting Help

- **Questions?** Check the main knowledge base
- **Issues?** File a GitHub issue
- **Contributions?** Pull requests welcome
- **Feedback?** Help improve documentation
