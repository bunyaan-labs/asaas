# AI Knowledge Base

This folder contains markdown documentation that the AI uses to answer questions about the system, features, and admin panel.

## Structure

Knowledge is organized by locale (language) and topic:

```
knowledge/
├── en/                          # English documentation
│   ├── getting-started/         # Onboarding and basic concepts
│   │   ├── copilot-guide.md     # Introduction to the AI copilot
│   │   └── data-access.md       # Data access levels and security
│   ├── features/                # Feature documentation
│   │   └── trust-layer.md       # Proposals, approvals, and reversions
│   └── admin-panel/             # Admin interface documentation
│       └── admin-guide.md       # Where to find and configure settings
│
└── ar/                          # Arabic documentation
    ├── getting-started/
    │   ├── copilot-guide.md
    │   └── data-access.md
    └── features/
        └── trust-layer.md
```

## How It Works

The AI plugin automatically:

1. Reads all `.md` files in `knowledge/en` and `knowledge/ar`
2. Splits each file on `## ` headings to create searchable sections
3. Builds a full-text search index on startup
4. Returns relevant sections when the user asks a question via `core_searchKnowledge` tool

## Adding New Documentation

### Location Guidelines

- **`getting-started/`** — Onboarding, basic concepts, setup
- **`features/`** — Feature explanations, how-to guides
- **`admin-panel/`** — Admin interface, configuration locations, menu navigation

### Format

1. Create a markdown file in the appropriate locale subfolder
2. Use `##` headings to create searchable sections
3. Each section becomes a separate knowledge entry

**Example:**

```markdown
# Feature Name

Intro paragraph.

## Section 1

Explanation of section 1.

## Section 2

Explanation of section 2.
```

### Best Practices

- Keep sections focused and concise
- Include admin paths (e.g., `/admin/globals/settings`)
- Explain where things are located
- Document field names and their purposes
- Clarify any non-obvious behavior

## How the AI Uses This

When a user asks:

- "Where is the favicon setting?" → AI searches knowledge for "favicon" → returns relevant section with admin path
- "How do I change the logo?" → AI searches knowledge → finds theme global documentation
- "What is a proposal?" → AI searches knowledge → returns trust-layer guide

The AI is instructed to **search knowledge first** before guessing, so accurate documentation helps prevent incorrect answers.

## For Developers

### Adding Custom Knowledge

Developers can extend the knowledge base with custom documentation:

#### Direct Integration (Standalone Plugin)

See: `../docs/KNOWLEDGE_BASE_GUIDE.md`

Register custom knowledge sources in your Payload config:

```typescript
import { aiPlugin } from '@bunyaan/payload-ai'
import { join } from 'node:path'

export default buildConfig({
  plugins: [
    aiPlugin({
      knowledgeSources: [
        {
          id: 'my-docs',
          content: join(process.cwd(), 'docs/ai-knowledge'),
        },
      ],
    }),
  ],
})
```

#### Asaas Plugin Integration

See: `../../asaas/docs/AI_KNOWLEDGE_EXTENSION.md`

If using Asaas, configure knowledge sources there:

```typescript
import { asaasPlugin } from '@bunyaan/asaas'

export default buildConfig({
  plugins: [
    asaasPlugin({
      aiKnowledgeSources: [
        {
          id: 'custom-features',
          path: './docs/ai-knowledge',
        },
      ],
    }),
  ],
})
```

### Creating a Knowledge File

Each file becomes searchable sections split by `## ` headings.

**Example:** `docs/ai-knowledge/en/features/my-feature.md`

```markdown
# My Custom Feature

Brief description of the feature.

## Configuration

How to configure it. Include admin paths:

- Location: `/admin/globals/my-settings`
- Steps to configure

## Usage Examples

How users/admins use the feature.

## Troubleshooting

Common issues and solutions.
```

### Full Developer Guides

- **Payload AI Plugin Developers** → Read `../docs/KNOWLEDGE_BASE_GUIDE.md`
- **Asaas Plugin Users** → Read `../../asaas/docs/AI_KNOWLEDGE_EXTENSION.md`
- **Knowledge File Format** → See section "Writing Knowledge Files" above

### Key Points

1. **Directory Structure** — Separate `en/` and `ar/` locales
2. **Markdown Format** — Use `## ` headings for sections
3. **Searchability** — Each section becomes searchable
4. **Admin Paths** — Include full paths (e.g., `/admin/globals/settings`)
5. **Examples** — Show step-by-step instructions
6. **Translations** — Provide Arabic versions for Arabic support

### Testing

After adding knowledge files:

1. Restart dev server
2. Open AI copilot
3. Ask questions about your feature
4. Verify correct documentation is returned
5. Iterate and improve

### Publishing

- **Standalone** — Knowledge lives in your project repo
- **Asaas Extensions** — Package with your extension
- **npm Packages** — Create shared knowledge packages

For more details, see the developer guides linked above.
