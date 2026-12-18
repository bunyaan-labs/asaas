[← Back to Feature Guides](../README.md#-feature-guides)

---

# Frontend Editor

Enable inline visual editing on your live website.

---

## Powered by Payload Frontend Editor

Asaas inline editing is built on [`@bunyaan/payload-frontend-editor`](https://github.com/bunyaan-labs/payload-frontend-editor), a Payload plugin that enables:
- **Live text editing**: WYSIWYG editing on the published page
- **Image replacement**: Click-to-upload image swapping
- **Role-based access**: Admin/editor-only editing mode
- **Instant persistence**: Changes save directly to Payload collections

---

## What's Included Out-of-the-Box

Asaas includes a complete inline editing system for content editors:

| Feature | Description | Configuration |
|---------|-------------|---------------|
| **Inline Text Editing** | Click any text to edit it live | Use `EditableText` component |
| **Image Replacement** | Click images to replace them | Use `EditableImage` component |
| **Background Images** | Edit section backgrounds | Use `EditableBackground` component |
| **Edit Toolbar** | Toggle edit mode, save indicator | Automatic in `AsaasLayout` |
| **Role-Based Access** | Only admin/editor roles can edit | Configure `allowedRoles` |
| **Instant Save** | Changes persist immediately | Built-in auto-save |
| **Localized Editing** | Edit content per locale | Respects current locale |
| **CSRF Protection** | Secure editing requests | Built-in security |
| **Media Upload** | Upload new images during edit | Saves to `page-media` |

**To configure:** `asaasPlugin({ frontendEditor: { allowedRoles: [...] } })`

**To extend:** Wrap any text/image in Editable components, use `useFrontendEdit()` hook

**To disable:** Set `frontendEditor: false` in `asaasPlugin` config

## Overview

The Frontend Editor lets authorized users edit content directly on the page:
- Click text to edit it
- Click images to replace them
- Changes save instantly to the CMS

## How It Works

```
Editor visits live page (while logged in)
        ↓
Sees edit toolbar
        ↓
Clicks editable content
        ↓
Makes changes inline
        ↓
Saves → Updates CMS database
```

## Enable Frontend Editor

The editor is enabled by default in `AsaasLayout`. Authorized users (admin, editor roles) see the toolbar automatically.

## Editable Components

### EditableText

Make text content editable:

```tsx
import { EditableText } from '@bunyaan/asaas/frontend-editor'

function HeroBlock({ id, title, description }) {
  return (
    <section>
      <EditableText
        value={title}
        field="title"
        blockId={id}
        className="text-4xl font-bold"
      />
      
      <EditableText
        value={description}
        field="description"
        blockId={id}
        multiline // For textarea fields
        className="text-lg"
      />
    </section>
  )
}
```

### EditableImage

Make images replaceable:

```tsx
import { EditableImage } from '@bunyaan/asaas/frontend-editor'

function HeroBlock({ id, image }) {
  return (
    <EditableImage
      image={image}
      field="image"
      blockId={id}
      className="w-full h-64 object-cover"
    />
  )
}
```

### EditableBackground

For background images:

```tsx
import { EditableBackground } from '@bunyaan/asaas/frontend-editor'

function BannerBlock({ id, backgroundImage }) {
  return (
    <EditableBackground
      image={backgroundImage}
      field="backgroundImage"
      blockId={id}
      className="py-24 bg-cover bg-center"
    >
      <h1>Banner Content</h1>
    </EditableBackground>
  )
}
```

## Schema Setup

Use `editableImageField` for image fields:

```typescript
import { editableImageField } from '@bunyaan/asaas/fields'

const HeroBlock: Block = {
  slug: 'hero',
  fields: [
    {
      name: 'title',
      type: 'text',
      localized: true,
    },
    editableImageField({
      name: 'image',
      relationTo: 'page-media',
    }),
  ],
}
```

## Checking Edit Mode

```tsx
'use client'
import { useFrontendEdit } from '@bunyaan/asaas/frontend-editor'

function MyBlock() {
  const { isEditing, canEdit } = useFrontendEdit()
  
  return (
    <div>
      {canEdit && (
        <span className="text-xs text-muted-foreground">
          {isEditing ? 'Edit mode' : 'Click toolbar to edit'}
        </span>
      )}
    </div>
  )
}
```

## Toolbar

The `FrontendEditToolbar` appears for authorized users:

- **Edit Toggle**: Enable/disable edit mode
- **Page Info**: Shows current page being edited
- **Save Indicator**: Shows when changes are saved

The toolbar is included automatically in `AsaasLayout`.

## Media Upload

When replacing images:
1. Click the editable image
2. File picker opens
3. Select new image
4. Image uploads to `page-media` collection
5. Block updates with new image

## Localized Content

Editable content respects the current locale:

```tsx
<EditableText
  value={title}
  field="title"
  blockId={id}
  locale={locale} // Edits the correct locale version
/>
```

## Permissions

Only users with these roles can edit:
- `admin`
- `editor`

Customize in `asaasPlugin`:

```typescript
asaasPlugin({
  frontendEditor: {
    allowedRoles: ['admin', 'editor', 'content-manager'],
  },
})
```

## Security

The frontend editor includes:
- **CSRF Protection**: Prevents cross-site attacks
- **Rate Limiting**: Prevents abuse
- **Input Sanitization**: Cleans HTML content
- **Role Verification**: Server-side permission checks

## Common Patterns

### Hero with Editable Content

```tsx
function HeroBlock({ id, title, subtitle, image, cta }) {
  return (
    <section className="relative">
      <EditableBackground
        image={image}
        field="image"
        blockId={id}
        className="py-24"
      >
        <div className="container text-center">
          <EditableText
            value={title}
            field="title"
            blockId={id}
            className="text-5xl font-bold text-white"
          />
          <EditableText
            value={subtitle}
            field="subtitle"
            blockId={id}
            className="text-xl text-white/80 mt-4"
          />
        </div>
      </EditableBackground>
    </section>
  )
}
```

### Card Grid with Editable Items

```tsx
function TeamBlock({ id, members }) {
  return (
    <div className="grid grid-cols-3 gap-6">
      {members.map((member, index) => (
        <div key={index} className="bg-card rounded-xl p-4">
          <EditableImage
            image={member.photo}
            field={`members.${index}.photo`}
            blockId={id}
            className="w-24 h-24 rounded-full"
          />
          <EditableText
            value={member.name}
            field={`members.${index}.name`}
            blockId={id}
            className="font-bold mt-2"
          />
        </div>
      ))}
    </div>
  )
}
```

## Best Practices

1. **Mark all visible text as editable**: Maximize flexibility for editors
2. **Use `multiline` for paragraphs**: Preserves line breaks
3. **Use appropriate media collection**: `page-media` for page content
4. **Test as editor**: Verify the editing experience
5. **Keep field paths accurate**: Match the schema structure

## Limitations

- Rich text (Lexical) requires admin panel for complex formatting
- Array items can be edited, but not reordered inline
- Block-level additions/deletions require admin panel

## Related

- [Blocks Guide](./blocks.md) — Building editable blocks
- [Media Storage Guide](./media-storage.md) — Upload configuration

---

[← Back to Feature Guides](../README.md#-feature-guides)
