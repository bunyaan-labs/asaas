← [Back to Documentation](../README.md)

---

# Lesson 9: Create a Custom Block

Let's build a DoctorCard block to showcase our clinic's doctors, using Asaas-specific features.

## What Makes an Asaas Block Different?

Unlike plain Payload CMS blocks, Asaas blocks leverage:
- **Asaas Fields**: Pre-built field types (`buttonField`, `iconField`, `editableImageField`)
- **Theme Integration**: Semantic tokens that adapt to light/dark mode
- **Locale Support**: RTL handling, translation functions
- **Frontend Editor**: Inline editing with `EditableText`, `EditableImage`
- **SDK Hooks**: `useAsaas()`, `useLocale()`, `useTheme()`
- **UI Components**: `AsaasButton`, `AsaasIcon`, `MediaRenderer`

## Plan the Block

The DoctorCard block will display:
- Doctor photo (using `editableImageField`)
- Name and title (editable inline)
- Specializations
- CTA button (using `buttonField`)

## Create Block Schema with Asaas Fields

Create `src/blocks/DoctorCard/config.ts`:

```typescript
import { Block } from 'payload'
import {
  editableImageField,
  buttonField,
  iconField,
} from '@bunyaan/asaas/fields'
import { commonBlockFields } from '@bunyaan/asaas/sdk/schema'

export const DoctorCardBlock: Block = {
  slug: 'doctor-card',
  labels: {
    singular: 'Doctor Card',
    plural: 'Doctor Cards',
  },
  fields: [
    // Section header
    {
      name: 'heading',
      type: 'text',
      label: 'Section Heading',
      localized: true, // Asaas: Enable translation
    },
    {
      name: 'subheading',
      type: 'text',
      label: 'Subheading',
      localized: true,
    },

    // Doctors array
    {
      name: 'doctors',
      type: 'array',
      label: 'Doctors',
      minRows: 1,
      maxRows: 6,
      fields: [
        {
          name: 'name',
          type: 'text',
          required: true,
          localized: true, // Translatable names
        },
        {
          name: 'title',
          type: 'text',
          label: 'Professional Title',
          localized: true,
        },
        {
          name: 'specializations',
          type: 'textarea',
          label: 'Specializations',
          localized: true,
        },
        // Asaas Field: editableImageField for Frontend Editor support
        editableImageField({
          name: 'photo',
          relationTo: 'page-media',
          required: true,
        }),
        // Asaas Field: iconField for Lucide icons
        iconField({
          name: 'icon',
          label: 'Specialty Icon',
        }),
      ],
    },

    // Asaas Field: buttonField for CTA
    buttonField({
      name: 'ctaButton',
      label: 'Call to Action Button',
    }),

    // Asaas: commonBlockFields adds alternateBgColor, paddingTop, paddingBottom
    ...commonBlockFields,
  ],
}
```

## Create Block Component with Asaas Features

Create `src/blocks/DoctorCard/Component.tsx`:

```tsx
'use client'

import React from 'react'
import { cn } from '@bunyaan/asaas/utils'
import {
  AsaasButton,
  AsaasIcon,
  MediaRenderer,
} from '@bunyaan/asaas/ui'
import { useLocale, useTheme } from '@bunyaan/asaas/providers'
import { useAsaas } from '@bunyaan/asaas/sdk'
import {
  EditableText,
  EditableImage,
  useFrontendEdit,
} from '@bunyaan/asaas/frontend-editor'
import { resolveButtonFieldProps } from '@bunyaan/asaas/utils'

interface Doctor {
  name: string
  title?: string
  specializations?: string
  photo: any
  icon?: { name: string }
}

interface Props {
  id: string
  heading?: string
  subheading?: string
  doctors: Doctor[]
  ctaButton?: any
  alternateBgColor?: boolean
  paddingTop?: 'none' | 'sm' | 'md' | 'lg'
  paddingBottom?: 'none' | 'sm' | 'md' | 'lg'
}

// Asaas: Padding utility
const paddingMap = {
  none: 'py-0',
  sm: 'py-8',
  md: 'py-16',
  lg: 'py-24',
}

export function DoctorCard({
  id,
  heading,
  subheading,
  doctors,
  ctaButton,
  alternateBgColor,
  paddingTop = 'md',
  paddingBottom = 'md',
}: Props) {
  // Asaas Hooks
  const { dir, t } = useLocale()           // Locale & RTL
  const { isDark, palette } = useTheme()   // Theme access
  const { urls } = useAsaas()              // Page URLs
  const { isEditing, canEdit } = useFrontendEdit() // Frontend Editor state

  return (
    <section
      dir={dir} // Asaas: RTL support
      className={cn(
        // Asaas: Use semantic tokens for theme support
        alternateBgColor ? 'bg-surface' : 'bg-background',
        paddingMap[paddingTop]?.replace('py-', 'pt-'),
        paddingMap[paddingBottom]?.replace('py-', 'pb-'),
      )}
    >
      <div className="container">
        {/* Header with Frontend Editor support */}
        {(heading || subheading) && (
          <div className="text-center mb-12">
            {heading && (
              <h2 className="text-3xl font-bold text-foreground mb-3">
                {/* Asaas: EditableText for inline editing */}
                <EditableText
                  value={heading}
                  field="heading"
                  blockId={id}
                  className="inline"
                />
              </h2>
            )}
            {subheading && (
              <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
                <EditableText
                  value={subheading}
                  field="subheading"
                  blockId={id}
                />
              </p>
            )}
          </div>
        )}

        {/* Doctor Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {doctors.map((doctor, index) => (
            <DoctorCardItem
              key={index}
              doctor={doctor}
              index={index}
              blockId={id}
              bookingUrl={urls.booking || '/booking'}
              t={t}
              isEditing={isEditing}
            />
          ))}
        </div>

        {/* CTA Button using Asaas buttonField */}
        {ctaButton?.label && (
          <div className="text-center mt-12">
            {/* Asaas: resolveButtonFieldProps converts buttonField to AsaasButton props */}
            <AsaasButton
              {...resolveButtonFieldProps(ctaButton)}
              size="lg"
            />
          </div>
        )}
      </div>
    </section>
  )
}

// Separate component for each doctor card
function DoctorCardItem({
  doctor,
  index,
  blockId,
  bookingUrl,
  t,
  isEditing,
}: {
  doctor: Doctor
  index: number
  blockId: string
  bookingUrl: string
  t: (key: string, fallback?: string) => string
  isEditing: boolean
}) {
  return (
    <div
      className={cn(
        // Asaas: Semantic tokens for theme support
        'bg-card border border-border rounded-2xl overflow-hidden',
        'transition-shadow hover:shadow-lg',
        // Asaas: Show edit indicator when editing
        isEditing && 'ring-2 ring-primary/20'
      )}
    >
      {/* Doctor Photo with Asaas EditableImage */}
      <div className="aspect-square relative bg-muted">
        <EditableImage
          image={doctor.photo}
          field={`doctors.${index}.photo`}
          blockId={blockId}
          className="w-full h-full"
        >
          {/* Asaas: MediaRenderer handles all image rendering */}
          <MediaRenderer
            media={doctor.photo}
            className="w-full h-full object-cover"
            sizes="(max-width: 768px) 100vw, 33vw"
          />
        </EditableImage>
      </div>

      {/* Doctor Info */}
      <div className="p-6">
        {/* Name with inline editing */}
        <h3 className="text-xl font-bold text-foreground">
          <EditableText
            value={doctor.name}
            field={`doctors.${index}.name`}
            blockId={blockId}
          />
        </h3>

        {/* Title with icon */}
        {doctor.title && (
          <div className="flex items-center gap-2 mt-1">
            {/* Asaas: AsaasIcon component for Lucide icons */}
            {doctor.icon?.name && (
              <AsaasIcon
                name={doctor.icon.name}
                size={16}
                className="text-primary"
              />
            )}
            <p className="text-primary font-medium">
              <EditableText
                value={doctor.title}
                field={`doctors.${index}.title`}
                blockId={blockId}
              />
            </p>
          </div>
        )}

        {/* Specializations */}
        {doctor.specializations && (
          <p className="text-muted-foreground mt-3 text-sm leading-relaxed">
            <EditableText
              value={doctor.specializations}
              field={`doctors.${index}.specializations`}
              blockId={blockId}
              multiline
            />
          </p>
        )}

        {/* Asaas: AsaasButton with theme-aware styling */}
        <AsaasButton
          variant="outline"
          className="mt-4 w-full"
          href={bookingUrl}
        >
          {/* Asaas: t() function for translations */}
          {t('clinic.bookWithDoctor', 'Book Appointment')}
        </AsaasButton>
      </div>
    </div>
  )
}
```

## Add Custom Translations

Create or update `src/i18n/userLocales.ts`:

```typescript
export const customLocales = {
  en: {
    clinic: {
      bookWithDoctor: 'Book Appointment',
      meetOurTeam: 'Meet Our Team',
      ourDoctors: 'Our Doctors',
      specialists: 'Our Specialists',
    },
  },
  ar: {
    clinic: {
      bookWithDoctor: 'احجز موعداً',
      meetOurTeam: 'تعرف على فريقنا',
      ourDoctors: 'أطباؤنا',
      specialists: 'المتخصصون لدينا',
    },
  },
  it: {
    clinic: {
      bookWithDoctor: 'Prenota Appuntamento',
      meetOurTeam: 'Conosci il Nostro Team',
      ourDoctors: 'I Nostri Medici',
      specialists: 'I Nostri Specialisti',
    },
  },
}
```

## Register the Block

Edit `src/payload.config.ts`:

```typescript
import { DoctorCardBlock } from './blocks/DoctorCard/config'

export default buildConfig({
  plugins: [
    asaasPlugin({
      // ... existing config
      extraBlocks: [DoctorCardBlock],
      
      // Register custom translations
      localization: {
        customLocales: () => import('./i18n/userLocales').then(m => m.customLocales),
      },
    }),
  ],
})
```

Create `src/app/(frontend)/blockRegistry.ts`:

```typescript
import { registerBlockComponents } from '@bunyaan/asaas/blocks'
import { DoctorCard } from '@/blocks/DoctorCard/Component'

// Register custom block components
registerBlockComponents({
  'doctor-card': DoctorCard,
})
```

Import in layout to ensure it runs:

```typescript
// src/app/(frontend)/layout.tsx
import './blockRegistry'
```

## Regenerate Types

```bash
pnpm generate:types
pnpm generate:importmap
```

Restart the dev server.

## Add Block to About Page

1. Go to `/admin` → **Collections** → **Pages** → **About Us**
2. Add a new block → Select **Doctor Card**
3. Configure:
   - **Heading**: "Meet Our Doctors"
   - **Subheading**: "Experienced professionals dedicated to your smile"
   - Add doctors with photos and specializations
   - **CTA Button**: Label "View All Services", Link to Services page
   - **Alternate Background**: ✓
4. Save

## Translate Block Content

1. Switch to Arabic locale (top-right pill)
2. **Heading**: "تعرف على أطبائنا"
3. **Subheading**: "متخصصون ذوو خبرة ملتزمون بابتسامتك"
4. Translate doctor names, titles, and specializations
5. Save

6. Switch to Italian
7. Translate all fields
8. Save

## Test Asaas Features

### 1. Theme Support
1. Toggle dark mode (theme switcher in header)
2. Verify:
   - ✅ Background adapts (bg-card, bg-surface)
   - ✅ Text colors change (text-foreground, text-muted-foreground)
   - ✅ Primary color applies to icons and buttons

### 2. RTL Support
1. Switch to Arabic
2. Verify:
   - ✅ Text aligns right
   - ✅ Grid flows right-to-left
   - ✅ Icons position correctly

### 3. Frontend Editor
1. Log in as admin
2. Visit the About page
3. Click the edit toolbar
4. Click on doctor name → Edit inline
5. Click on photo → Replace image
6. Changes save automatically

### 4. Translations
1. Switch languages using the language switcher
2. Verify:
   - ✅ Heading/subheading translate
   - ✅ "Book Appointment" button translates
   - ✅ Doctor info translates

## Asaas Features Used

| Feature | Usage |
|---------|-------|
| `editableImageField` | Photo upload with Frontend Editor |
| `buttonField` | CTA with link, icon, styling |
| `iconField` | Specialty icon selector |
| `commonBlockFields` | Background, padding options |
| `useLocale()` | RTL direction, translations |
| `useTheme()` | Dark mode, palette access |
| `useAsaas()` | Page URLs |
| `useFrontendEdit()` | Edit mode detection |
| `EditableText` | Inline text editing |
| `EditableImage` | Inline image editing |
| `AsaasButton` | Theme-aware button |
| `AsaasIcon` | Lucide icon component |
| `MediaRenderer` | Optimized image rendering |
| `resolveButtonFieldProps` | buttonField → props |
| Semantic tokens | `bg-card`, `text-foreground`, etc. |

## Block Best Practices Review

Our block follows all Asaas patterns:

✅ Uses Asaas field types (`editableImageField`, `buttonField`, `iconField`)  
✅ Includes `commonBlockFields` for consistency  
✅ Localized fields with `localized: true`  
✅ Uses `dir={dir}` for RTL support  
✅ Uses semantic tokens (no hardcoded colors)  
✅ Integrates Frontend Editor (`EditableText`, `EditableImage`)  
✅ Uses Asaas hooks (`useLocale`, `useTheme`, `useAsaas`)  
✅ Uses Asaas UI components (`AsaasButton`, `AsaasIcon`, `MediaRenderer`)  
✅ Custom translations via `t()` function

## Next Step

Let's enable user accounts so patients can register and manage their bookings.

→ [Lesson 10: User Authentication](./10-auth.md)

---

← [Back to Documentation](../README.md)
