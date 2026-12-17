← [Back to Documentation](../README.md)

---

# Part 8: Create a Custom Block

Let's build a DoctorCard block to showcase our clinic's doctors.

## Plan the Block

The DoctorCard block will display:
- Doctor photo
- Name and title
- Specializations
- "Book with this doctor" button

## Create Block Schema

Create `src/blocks/DoctorCard/config.ts`:

```typescript
import { Block } from 'payload'

export const DoctorCardBlock: Block = {
  slug: 'doctor-card',
  labels: {
    singular: 'Doctor Card',
    plural: 'Doctor Cards',
  },
  fields: [
    {
      name: 'heading',
      type: 'text',
      label: 'Section Heading',
      localized: true,
    },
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
          localized: true,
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
        {
          name: 'photo',
          type: 'upload',
          relationTo: 'page-media',
          required: true,
        },
      ],
    },
    {
      name: 'alternateBgColor',
      type: 'checkbox',
      label: 'Use alternate background color',
      defaultValue: false,
    },
  ],
}
```

## Create Block Component

Create `src/blocks/DoctorCard/Component.tsx`:

```tsx
'use client'

import React from 'react'
import { cn } from '@bunyaan/asaas/utils'
import { MediaRenderer, AsaasButton } from '@bunyaan/asaas/ui'
import { useLocale } from '@bunyaan/asaas/providers'
import { EditableText, EditableImage } from '@bunyaan/asaas/frontend-editor'

interface Doctor {
  name: string
  title?: string
  specializations?: string
  photo: any
}

interface Props {
  id: string
  heading?: string
  doctors: Doctor[]
  alternateBgColor?: boolean
}

export function DoctorCard({ id, heading, doctors, alternateBgColor }: Props) {
  const { dir, t } = useLocale()

  return (
    <section
      dir={dir}
      className={cn(
        'py-16',
        alternateBgColor ? 'bg-surface' : 'bg-background'
      )}
    >
      <div className="container">
        {heading && (
          <h2 className="text-3xl font-bold text-foreground text-center mb-12">
            <EditableText value={heading} field="heading" blockId={id} />
          </h2>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {doctors.map((doctor, index) => (
            <div
              key={index}
              className="bg-card border border-border rounded-2xl overflow-hidden"
            >
              {/* Doctor Photo */}
              <div className="aspect-square relative">
                <EditableImage
                  image={doctor.photo}
                  field={`doctors.${index}.photo`}
                  blockId={id}
                  className="w-full h-full object-cover"
                />
              </div>

              {/* Doctor Info */}
              <div className="p-6">
                <h3 className="text-xl font-bold text-foreground">
                  <EditableText
                    value={doctor.name}
                    field={`doctors.${index}.name`}
                    blockId={id}
                  />
                </h3>

                {doctor.title && (
                  <p className="text-primary font-medium mt-1">
                    <EditableText
                      value={doctor.title}
                      field={`doctors.${index}.title`}
                      blockId={id}
                    />
                  </p>
                )}

                {doctor.specializations && (
                  <p className="text-muted-foreground mt-3 text-sm">
                    <EditableText
                      value={doctor.specializations}
                      field={`doctors.${index}.specializations`}
                      blockId={id}
                      multiline
                    />
                  </p>
                )}

                <AsaasButton
                  variant="outline"
                  className="mt-4 w-full"
                  href="/booking"
                >
                  {t('clinic.bookAppointment', 'Book Appointment')}
                </AsaasButton>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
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
   - Add doctors:
     - Dr. Sarah Smith - General Dentist - Upload photo
     - Dr. Ahmed Hassan - Oral Surgeon - Upload photo
   - Enable **Alternate Background**
4. Save

## Translate Block Content

1. Switch to Arabic locale
2. **Heading**: "تعرف على أطبائنا"
3. Translate doctor names and titles
4. Save

5. Switch to Italian
6. **Heading**: "Incontra i Nostri Medici"
7. Translate content
8. Save

## Test the Block

1. Visit [http://localhost:3030/about](http://localhost:3030/about)
2. Verify:
   - ✅ Doctor cards display correctly
   - ✅ Photos load
   - ✅ "Book Appointment" buttons link to /booking
   - ✅ RTL layout works in Arabic
   - ✅ Translations display correctly

## Test Frontend Editing

1. Log in as admin
2. Visit the About page
3. Click the edit toolbar
4. Click on doctor name or title
5. Edit inline
6. Changes save automatically

## What We've Done

✅ Created DoctorCard block schema  
✅ Built React component with theme tokens  
✅ Added locale support (RTL, translations)  
✅ Integrated Frontend Editor  
✅ Registered block in Payload  
✅ Added block to About page  
✅ Translated content

## Block Best Practices Review

Our block follows all best practices:
- ✅ Uses semantic tokens (`bg-card`, `text-foreground`)
- ✅ Localized fields
- ✅ RTL support with `dir={dir}`
- ✅ Editable with `EditableText`, `EditableImage`
- ✅ Uses `AsaasButton` component
- ✅ Responsive grid layout
- ✅ Alternate background option

## Next Step

Let's enable user accounts so patients can register and manage their bookings.

→ [Part 9: User Authentication](./09-auth.md)

---

← [Back to Documentation](../README.md)
