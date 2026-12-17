← [Back to Documentation](../README.md)

---

# @bunyaan/payload-frontend-editor

Live in-page visual editing for Payload CMS content.

## Installation

```bash
pnpm add @bunyaan/payload-frontend-editor
```

## Basic Usage

```typescript
// payload.config.ts
import { buildConfig } from 'payload'
import { frontendEditorPlugin } from '@bunyaan/payload-frontend-editor'

export default buildConfig({
  plugins: [
    frontendEditorPlugin({
      collections: ['pages', 'products'],
    }),
  ],
})
```

When using with Asaas, the plugin is bundled:

```typescript
import { asaasPlugin } from '@bunyaan/asaas'

asaasPlugin({
  frontendEditor: {
    collections: ['pages', 'products', 'services'],
  },
})
```

## Plugin Options

```typescript
interface FrontendEditorOptions {
  // Collections to enable editing on
  collections: string[]
  
  // Show floating toolbar
  toolbar?: boolean
  
  // Disable the plugin
  disabled?: boolean
}
```

## Components

### EditableText

Inline text editing with auto-save.

```tsx
import { EditableText } from '@bunyaan/asaas/frontend-editor'

export function ProductTitle({ product }: { product: Product }) {
  return (
    <EditableText
      collection="products"
      id={product.id}
      field="title"
      initialValue={product.title}
    >
      <h1>{product.title}</h1>
    </EditableText>
  )
}
```

**Props**:

| Prop | Type | Description |
|------|------|-------------|
| `collection` | `string` | Payload collection slug |
| `id` | `string` | Document ID |
| `field` | `string` | Field path to edit |
| `initialValue` | `string` | Current field value |
| `children` | `ReactNode` | Display content |
| `className` | `string` | Additional CSS classes |
| `onSave` | `(value: string) => void` | Callback after save |

### EditableImage

Inline image replacement.

```tsx
import { EditableImage } from '@bunyaan/asaas/frontend-editor'

export function ProductImage({ product }: { product: Product }) {
  return (
    <EditableImage
      collection="products"
      id={product.id}
      field="featuredImage"
      initialValue={product.featuredImage}
    />
  )
}
```

**Props**:

| Prop | Type | Description |
|------|------|-------------|
| `collection` | `string` | Payload collection slug |
| `id` | `string` | Document ID |
| `field` | `string` | Field path to edit |
| `initialValue` | `Media` | Current image object |
| `aspectRatio` | `string` | Optional aspect ratio constraint |
| `onSave` | `(media: Media) => void` | Callback after save |

### EditableRichText

Lexical rich text editing.

```tsx
import { EditableRichText } from '@bunyaan/asaas/frontend-editor'

export function ProductDescription({ product }: { product: Product }) {
  return (
    <EditableRichText
      collection="products"
      id={product.id}
      field="description"
      initialValue={product.description}
    />
  )
}
```

### FrontendEditToolbar

Floating toolbar with save/cancel actions.

```tsx
import { FrontendEditToolbar } from '@bunyaan/asaas/frontend-editor'

export function EditorLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <FrontendEditToolbar />
    </>
  )
}
```

## Edit Mode Detection

### useIsEditing

Check if edit mode is active.

```tsx
'use client'
import { useIsEditing } from '@bunyaan/asaas/frontend-editor'

export function ProductCard({ product }: { product: Product }) {
  const isEditing = useIsEditing()
  
  return (
    <div className={isEditing ? 'outline outline-blue-500' : ''}>
      {/* content */}
    </div>
  )
}
```

### useFrontendEditor

Full editor context access.

```tsx
'use client'
import { useFrontendEditor } from '@bunyaan/asaas/frontend-editor'

export function EditorControls() {
  const { 
    isEditing, 
    startEditing, 
    stopEditing,
    hasChanges,
    save,
    discard,
  } = useFrontendEditor()
  
  return (
    <div>
      {isEditing ? (
        <>
          <button onClick={save} disabled={!hasChanges}>Save</button>
          <button onClick={discard}>Cancel</button>
        </>
      ) : (
        <button onClick={startEditing}>Edit</button>
      )}
    </div>
  )
}
```

## Access Control

The plugin respects Payload's access control. Users can only edit documents they have `update` permission for.

```typescript
// In collection config
{
  slug: 'products',
  access: {
    update: ({ req: { user } }) => {
      if (user?.role === 'admin') return true
      if (user?.role === 'editor') return true
      return false
    },
  },
}
```

## Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Cmd/Ctrl + S` | Save changes |
| `Escape` | Cancel editing |
| `Cmd/Ctrl + E` | Toggle edit mode |

## Styling

The editor components use CSS classes you can override:

```css
/* Edit mode wrapper */
.fe-editable {
  outline: 2px dashed transparent;
  transition: outline-color 0.2s;
}

.fe-editable:hover {
  outline-color: var(--color-primary);
}

/* Toolbar */
.fe-toolbar {
  position: fixed;
  bottom: 1rem;
  right: 1rem;
}
```

## Directory Structure

```
plugins/frontend-editor/src/
├── index.ts                 # Plugin factory
├── components/
│   ├── EditableText.tsx
│   ├── EditableImage.tsx
│   ├── EditableRichText.tsx
│   └── FrontendEditToolbar.tsx
├── hooks/
│   ├── useIsEditing.ts
│   └── useFrontendEditor.ts
├── providers/
│   └── FrontendEditorProvider.tsx
└── client.ts                # Client exports
```

---

← [Back to Documentation](../README.md)
