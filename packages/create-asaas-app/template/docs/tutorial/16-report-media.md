# Lesson 16: Report Media Collection

Create a dedicated media collection for attaching files to patient reports.

## Learning Objectives

- Create an Asaas media collection
- Configure file upload restrictions
- Link media to patient reports
- Secure file access to authorized users

## Prerequisites

- Completed [Lesson 15: Patient Reports](./15-patient-reports.md)
- Understanding of Payload media collections

## Why a Separate Media Collection?

Patient reports often include attachments:

- Lab result PDFs
- X-ray images
- Prescription documents
- Medical certificates

A dedicated media collection provides:

- **Security**: Restrict access to patient's own files
- **Organization**: Keep medical files separate from general media
- **Validation**: Enforce file types and sizes
- **HIPAA consideration**: Better audit trail for medical documents

## Step 1: Create the Report Media Collection

```typescript
// src/collections/ReportMedia.ts
import { CollectionConfig } from 'payload/types'
import path from 'path'

export const ReportMedia: CollectionConfig = {
  slug: 'report-media',
  labels: {
    singular: 'Report Attachment',
    plural: 'Report Attachments',
  },
  admin: {
    useAsTitle: 'filename',
    group: 'Clinic',
    description: 'File attachments for patient reports',
    custom: {
      icon: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/>
      </svg>`,
    },
  },
  access: {
    // Only admins can upload
    create: ({ req: { user } }) => user?.role === 'admin',
    update: ({ req: { user } }) => user?.role === 'admin',
    delete: ({ req: { user } }) => user?.role === 'admin',
    // Patients can only read files attached to their own reports
    read: async ({ req: { user, payload } }) => {
      if (!user) return false
      if (user.role === 'admin') return true
      
      // For patients, we need to check if the file belongs to their report
      // This is handled via the report relationship
      return {
        'report.patient': { equals: user.id },
      }
    },
  },
  upload: {
    // Store in a dedicated directory
    staticDir: path.resolve(__dirname, '../../media/reports'),
    staticURL: '/media/reports',
    
    // Allowed file types
    mimeTypes: [
      'application/pdf',
      'image/jpeg',
      'image/png',
      'image/webp',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ],
    
    // File size limit (10MB)
    filesizeLimit: 10 * 1024 * 1024,
    
    // Image resize options (for image attachments)
    imageSizes: [
      {
        name: 'thumbnail',
        width: 200,
        height: 200,
        position: 'centre',
      },
      {
        name: 'preview',
        width: 800,
        height: 600,
        position: 'centre',
      },
    ],
  },
  fields: [
    {
      name: 'report',
      type: 'relationship',
      relationTo: 'patient-reports',
      required: true,
      admin: {
        description: 'The report this file is attached to',
      },
    },
    {
      name: 'description',
      type: 'text',
      admin: {
        description: 'Brief description of the attachment',
      },
    },
    {
      name: 'fileType',
      type: 'select',
      required: true,
      options: [
        { label: 'Lab Results', value: 'lab-results' },
        { label: 'Imaging (X-Ray, MRI, etc.)', value: 'imaging' },
        { label: 'Prescription', value: 'prescription' },
        { label: 'Medical Certificate', value: 'certificate' },
        { label: 'Referral Letter', value: 'referral' },
        { label: 'Other Document', value: 'other' },
      ],
    },
    {
      name: 'isConfidential',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        description: 'Mark as highly confidential (additional access restrictions)',
      },
    },
    {
      name: 'uploadedBy',
      type: 'relationship',
      relationTo: 'users',
      admin: {
        readOnly: true,
        position: 'sidebar',
      },
    },
  ],
  hooks: {
    beforeChange: [
      async ({ req, data }) => {
        // Automatically set who uploaded the file
        if (req.user && !data.uploadedBy) {
          data.uploadedBy = req.user.id
        }
        return data
      },
    ],
  },
}
```

## Step 2: Update Patient Reports Collection

Add a relationship to show attachments on the report:

```typescript
// Update src/collections/PatientReports.ts

// Add this field to the fields array:
{
  name: 'attachments',
  type: 'join',
  collection: 'report-media',
  on: 'report',
  admin: {
    description: 'Files attached to this report',
  },
},
```

Or use a relationship array field:

```typescript
{
  name: 'attachments',
  type: 'relationship',
  relationTo: 'report-media',
  hasMany: true,
  admin: {
    description: 'Attach files to this report',
  },
},
```

## Step 3: Register the Collection

```typescript
// src/payload.config.ts
import { buildConfig } from 'payload/config'
import { asaasConfig } from '@asaas/core'
import { PatientReports } from './collections/PatientReports'
import { ReportMedia } from './collections/ReportMedia'

export default buildConfig({
  ...asaasConfig({
    // ... other config
  }),
  collections: [
    PatientReports,
    ReportMedia,
    // ... other collections
  ],
})
```

## Step 4: Create the Media Directory

Ensure the upload directory exists:

```bash
mkdir -p media/reports
```

Add to `.gitignore`:

```gitignore
# Patient report media
media/reports/*
!media/reports/.gitkeep
```

Create a `.gitkeep` file:

```bash
touch media/reports/.gitkeep
```

## Step 5: Secure File Serving

For production, ensure files are served securely. Update your middleware or use signed URLs:

```typescript
// src/middleware/secure-media.ts
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

export async function middleware(request: NextRequest) {
  // Check if requesting report media
  if (request.nextUrl.pathname.startsWith('/media/reports/')) {
    // Verify user is authenticated
    const session = request.cookies.get('payload-token')
    
    if (!session) {
      return NextResponse.redirect(new URL('/login', request.url))
    }
    
    // Additional checks can be added here
    // In production, verify the user owns the report
  }
  
  return NextResponse.next()
}

export const config = {
  matcher: '/media/reports/:path*',
}
```

## Step 6: Using the Media Collection

### Uploading Files via Admin

1. Open admin panel → **Clinic** → **Report Attachments**
2. Click **Create New**
3. Upload a file (PDF, image, or document)
4. Select the associated report
5. Add description and file type
6. Click **Save**

### Uploading While Creating a Report

If using the relationship array approach:

1. Create or edit a Patient Report
2. Scroll to the **Attachments** field
3. Click **Add Attachment**
4. Upload the file and fill in details
5. Save the report

## Step 7: Display Attachments to Patients

Create a component to show report attachments:

```tsx
// src/components/ReportAttachments.tsx
'use client'

import { useEffect, useState } from 'react'

interface Attachment {
  id: string
  filename: string
  description?: string
  fileType: string
  mimeType: string
  url: string
}

interface ReportAttachmentsProps {
  reportId: string
}

export function ReportAttachments({ reportId }: ReportAttachmentsProps) {
  const [attachments, setAttachments] = useState<Attachment[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function fetchAttachments() {
      try {
        const res = await fetch(`/api/report-media?where[report][equals]=${reportId}`)
        const data = await res.json()
        setAttachments(data.docs || [])
      } catch (error) {
        console.error('Failed to fetch attachments:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchAttachments()
  }, [reportId])

  if (loading) return <p>Loading attachments...</p>
  if (attachments.length === 0) return null

  const getFileIcon = (mimeType: string) => {
    if (mimeType === 'application/pdf') return '📄'
    if (mimeType.startsWith('image/')) return '🖼️'
    return '📎'
  }

  return (
    <div className="report-attachments">
      <h3>Attachments</h3>
      <ul className="attachment-list">
        {attachments.map((attachment) => (
          <li key={attachment.id} className="attachment-item">
            <span className="attachment-icon">
              {getFileIcon(attachment.mimeType)}
            </span>
            <div className="attachment-info">
              <a 
                href={attachment.url} 
                target="_blank" 
                rel="noopener noreferrer"
                className="attachment-link"
              >
                {attachment.filename}
              </a>
              {attachment.description && (
                <p className="attachment-description">{attachment.description}</p>
              )}
              <span className="attachment-type">{attachment.fileType}</span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
```

## Supported File Types

| Type | MIME Type | Use Case |
|------|-----------|----------|
| PDF | application/pdf | Lab results, prescriptions |
| JPEG | image/jpeg | X-rays, photos |
| PNG | image/png | Medical images |
| WebP | image/webp | Compressed images |
| DOC | application/msword | Legacy documents |
| DOCX | application/vnd... | Word documents |

## Security Considerations

1. **Access Control**: Files inherit access from their parent report
2. **File Validation**: Only allowed MIME types are accepted
3. **Size Limits**: 10MB maximum prevents abuse
4. **Audit Trail**: `uploadedBy` tracks who uploaded each file
5. **Confidential Flag**: Extra flag for highly sensitive documents

## Summary

You've created:

- ✅ Dedicated media collection for report attachments
- ✅ Secure file upload with type and size restrictions
- ✅ Access control tied to patient reports
- ✅ Attachment relationship to parent reports
- ✅ Frontend component to display attachments

## What's Next?

In [Lesson 17: Reports List Block](./17-reports-block.md), you'll create a custom UI block to display patient reports on the account page.

---

**Checkpoint**: Upload a test PDF to a patient report and verify it appears in the admin panel.
