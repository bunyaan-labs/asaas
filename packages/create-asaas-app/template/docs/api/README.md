← [Back to Documentation](../README.md)

---

# API Reference

Technical documentation for Asaas SDK functions, components, and utilities.

## Overview

This reference documents the public API of `@bunyaan/asaas`. It's organized by category:

| Section | Contents |
|---------|----------|
| [SDK Hooks](./sdk-hooks.md) | React hooks for client components |
| [UI Components](./ui-components.md) | Reusable UI components |
| [All Blocks Reference](./all-blocks.md) | 50+ pre-built page blocks |
| [All Fields Reference](./all-fields.md) | Complete field factories reference |
| [Custom Fields](./custom-fields.md) | Payload field factories |
| [Server Utilities](./server-utilities.md) | Server-side functions |
| [Providers](./providers.md) | React context providers |

## Import Conventions

Always import from the appropriate subpath:

```typescript
// Client components
import { useLocale, useTheme } from '@bunyaan/asaas/providers'
import { AsaasButton, SearchBar } from '@bunyaan/asaas/ui'

// Server components
import { getRequestLocale } from '@bunyaan/asaas/core'
import { asaasServer } from '@bunyaan/asaas/sdk/server'

// Schema/config
import { buttonField, link } from '@bunyaan/asaas/fields'
import { defineBlock } from '@bunyaan/asaas/sdk/schema'
```

## Subpath Reference

| Subpath | Environment | Contents |
|---------|-------------|----------|
| `@bunyaan/asaas/sdk` | Client | Main SDK: `useAsaas`, flow hooks |
| `@bunyaan/asaas/sdk/server` | Server | Server SDK: `asaasServer` |
| `@bunyaan/asaas/sdk/schema` | Config | Schema SDK: `defineBlock` |
| `@bunyaan/asaas/providers` | Client | Context providers and hooks |
| `@bunyaan/asaas/ui` | Client | UI components |
| `@bunyaan/asaas/fields` | Config | Payload field factories |
| `@bunyaan/asaas/core` | Shared | Core utilities |
| `@bunyaan/asaas/utils` | Shared | Helper utilities |
| `@bunyaan/asaas/views` | Server | Page views and layouts |
| `@bunyaan/asaas/blocks` | Shared | Block configs and components |

## TypeScript Types

Types are exported alongside functions:

```typescript
import type { LocaleConfig, ThemeData } from '@bunyaan/asaas/core'
import type { AsaasButtonProps } from '@bunyaan/asaas/ui'
```

## Version

This documentation is for `@bunyaan/asaas@^1.0.0` with Payload CMS v3.

---

Navigate to specific sections:
- [SDK Hooks →](./sdk-hooks.md)
- [UI Components →](./ui-components.md)
- [All Blocks Reference →](./all-blocks.md)
- [All Fields Reference →](./all-fields.md)
- [Custom Fields →](./custom-fields.md)
- [Server Utilities →](./server-utilities.md)
- [Providers →](./providers.md)

---

← [Back to Documentation](../README.md)
