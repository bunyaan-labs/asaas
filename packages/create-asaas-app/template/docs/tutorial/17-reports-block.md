# Lesson 17: Patient Reports Block

Create a custom UI block that displays all reports for the logged-in patient on their account page.

## Learning Objectives

- Create a custom Asaas block
- Fetch user-specific data in blocks
- Register the block with the page builder
- Add the block to the My Account page

## Prerequisites

- Completed [Lesson 15: Patient Reports](./15-patient-reports.md)
- Completed [Lesson 16: Report Media](./16-report-media.md)
- Understanding of React components

## Overview

The **Patient Reports Block** will:

1. Display only on authenticated pages (My Account)
2. Show all published reports for the current user
3. Link to individual report detail pages
4. Show report type, date, and summary

## Step 1: Create the Block Component

First, create the React component that renders the reports list:

```tsx
// src/blocks/PatientReportsBlock/index.tsx
import React from 'react'
import Link from 'next/link'
import { asaasServer } from '@bunyaan/asaas/server'
import type { PatientReport } from '@/payload-types'

import './styles.css'

export interface PatientReportsBlockProps {
  blockType: 'patientReportsBlock'
  title?: string
  emptyMessage?: string
  showReportType?: boolean
  showDate?: boolean
  showSummary?: boolean
  limit?: number
}

export async function PatientReportsBlock({
  title = 'My Reports',
  emptyMessage = 'No reports available yet.',
  showReportType = true,
  showDate = true,
  showSummary = true,
  limit = 10,
}: PatientReportsBlockProps) {
  // Get current user from session
  const user = await asaasServer.auth.getCurrentUser()
  
  if (!user) {
    return (
      <div className="patient-reports-block">
        <p className="login-prompt">
          Please <Link href="/login">log in</Link> to view your reports.
        </p>
      </div>
    )
  }

  // Fetch reports for the current user
  const payload = await asaasServer.getPayload()
  
  const { docs: reports } = await payload.find({
    collection: 'patient-reports',
    where: {
      and: [
        { patient: { equals: user.id } },
        { status: { equals: 'published' } },
      ],
    },
    sort: '-publishedAt',
    limit,
  })

  const getReportTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      'lab-results': 'Lab Results',
      'consultation': 'Consultation Notes',
      'imaging': 'Imaging Report',
      'prescription': 'Prescription',
      'follow-up': 'Follow-up Summary',
      'other': 'Other',
    }
    return labels[type] || type
  }

  const getReportTypeIcon = (type: string) => {
    const icons: Record<string, string> = {
      'lab-results': '🧪',
      'consultation': '👨‍⚕️',
      'imaging': '🔬',
      'prescription': '💊',
      'follow-up': '📋',
      'other': '📄',
    }
    return icons[type] || '📄'
  }

  return (
    <section className="patient-reports-block">
      {title && <h2 className="reports-title">{title}</h2>}
      
      {reports.length === 0 ? (
        <p className="empty-message">{emptyMessage}</p>
      ) : (
        <ul className="reports-list">
          {reports.map((report: PatientReport) => (
            <li key={report.id} className="report-item">
              <Link href={`/account/reports/${report.id}`} className="report-link">
                <div className="report-icon">
                  {getReportTypeIcon(report.reportType)}
                </div>
                <div className="report-content">
                  <h3 className="report-title">{report.title}</h3>
                  
                  <div className="report-meta">
                    {showReportType && (
                      <span className="report-type">
                        {getReportTypeLabel(report.reportType)}
                      </span>
                    )}
                    {showDate && report.reportDate && (
                      <span className="report-date">
                        {new Date(report.reportDate).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                  
                  {showSummary && report.summary && (
                    <p className="report-summary">{report.summary}</p>
                  )}
                </div>
                
                <span className="report-arrow">→</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      
      {reports.length >= limit && (
        <div className="view-all">
          <Link href="/account/reports">View All Reports</Link>
        </div>
      )}
    </section>
  )
}

export default PatientReportsBlock
```

## Step 2: Add Styles

```css
/* src/blocks/PatientReportsBlock/styles.css */
.patient-reports-block {
  padding: 2rem;
  background: var(--color-background, #ffffff);
  border-radius: 8px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}

.reports-title {
  font-size: 1.5rem;
  font-weight: 600;
  margin-bottom: 1.5rem;
  color: var(--color-text, #1a1a1a);
}

.login-prompt {
  text-align: center;
  color: var(--color-text-muted, #666);
}

.login-prompt a {
  color: var(--color-primary, #0066cc);
  text-decoration: underline;
}

.empty-message {
  text-align: center;
  color: var(--color-text-muted, #666);
  padding: 2rem;
}

.reports-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.report-item {
  border: 1px solid var(--color-border, #e5e5e5);
  border-radius: 8px;
  overflow: hidden;
  transition: box-shadow 0.2s ease;
}

.report-item:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.report-link {
  display: flex;
  align-items: center;
  padding: 1rem 1.5rem;
  text-decoration: none;
  color: inherit;
  gap: 1rem;
}

.report-icon {
  font-size: 2rem;
  flex-shrink: 0;
}

.report-content {
  flex: 1;
  min-width: 0;
}

.report-content .report-title {
  font-size: 1.1rem;
  font-weight: 600;
  margin: 0 0 0.5rem 0;
  color: var(--color-text, #1a1a1a);
}

.report-meta {
  display: flex;
  gap: 1rem;
  font-size: 0.875rem;
  color: var(--color-text-muted, #666);
  margin-bottom: 0.5rem;
}

.report-type {
  background: var(--color-primary-light, #e6f0ff);
  color: var(--color-primary, #0066cc);
  padding: 0.125rem 0.5rem;
  border-radius: 4px;
  font-weight: 500;
}

.report-summary {
  font-size: 0.875rem;
  color: var(--color-text-muted, #666);
  margin: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.report-arrow {
  font-size: 1.25rem;
  color: var(--color-text-muted, #999);
  flex-shrink: 0;
}

.view-all {
  text-align: center;
  margin-top: 1.5rem;
  padding-top: 1.5rem;
  border-top: 1px solid var(--color-border, #e5e5e5);
}

.view-all a {
  color: var(--color-primary, #0066cc);
  text-decoration: none;
  font-weight: 500;
}

.view-all a:hover {
  text-decoration: underline;
}

/* Dark mode support */
@media (prefers-color-scheme: dark) {
  .patient-reports-block {
    background: var(--color-background-dark, #1a1a1a);
  }
  
  .report-item {
    border-color: var(--color-border-dark, #333);
  }
}
```

## Step 3: Create the Block Config

Define the block schema for the page builder:

```typescript
// src/blocks/PatientReportsBlock/config.ts
import { Block } from 'payload/types'

export const PatientReportsBlockConfig: Block = {
  slug: 'patientReportsBlock',
  labels: {
    singular: 'Patient Reports',
    plural: 'Patient Reports Blocks',
  },
  imageURL: '/blocks/patient-reports-preview.png',
  imageAltText: 'A list of patient reports',
  fields: [
    {
      name: 'title',
      type: 'text',
      defaultValue: 'My Reports',
      admin: {
        description: 'Section title',
      },
    },
    {
      name: 'emptyMessage',
      type: 'text',
      defaultValue: 'No reports available yet.',
      admin: {
        description: 'Message shown when patient has no reports',
      },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'showReportType',
          type: 'checkbox',
          defaultValue: true,
          admin: {
            width: '33%',
          },
        },
        {
          name: 'showDate',
          type: 'checkbox',
          defaultValue: true,
          admin: {
            width: '33%',
          },
        },
        {
          name: 'showSummary',
          type: 'checkbox',
          defaultValue: true,
          admin: {
            width: '33%',
          },
        },
      ],
    },
    {
      name: 'limit',
      type: 'number',
      defaultValue: 10,
      min: 1,
      max: 50,
      admin: {
        description: 'Maximum number of reports to display',
      },
    },
  ],
}
```

## Step 4: Register the Block

Add the block to your Asaas configuration:

```typescript
// src/asaas.config.ts
import { defineAsaasConfig } from '@bunyaan/asaas'
import { PatientReportsBlockConfig } from './blocks/PatientReportsBlock/config'
import { PatientReportsBlock } from './blocks/PatientReportsBlock'

export default defineAsaasConfig({
  // ... other config
  blocks: {
    patientReportsBlock: {
      config: PatientReportsBlockConfig,
      component: PatientReportsBlock,
    },
  },
})
```

Or register in Payload config directly:

```typescript
// src/payload.config.ts
import { PatientReportsBlockConfig } from './blocks/PatientReportsBlock/config'

export default buildConfig({
  // ... other config
  editor: lexicalEditor({
    features: ({ defaultFeatures }) => [
      ...defaultFeatures,
      // ... other features
    ],
  }),
  globals: [
    // ... globals
  ],
  blocks: [
    PatientReportsBlockConfig,
    // ... other blocks
  ],
})
```

## Step 5: Add Block to Account Page

Now add the block to the My Account page:

### Via Admin Panel

1. Navigate to **Pages** in the admin panel
2. Find or create the **My Account** page
3. In the page builder, click **Add Block**
4. Select **Patient Reports**
5. Configure the block options:
   - Title: "My Medical Reports"
   - Show Report Type: ✓
   - Show Date: ✓
   - Show Summary: ✓
   - Limit: 5
6. Save the page

### Via Seed Script

```typescript
// src/seed/account-page.ts
await payload.update({
  collection: 'pages',
  where: { slug: { equals: 'account' } },
  data: {
    layout: [
      // ... existing blocks
      {
        blockType: 'patientReportsBlock',
        title: 'My Medical Reports',
        emptyMessage: 'You have no reports yet. After your appointments, your doctor may add reports here.',
        showReportType: true,
        showDate: true,
        showSummary: true,
        limit: 5,
      },
    ],
  },
})
```

## Step 6: Create Report Detail Page

Create a dynamic route for viewing individual reports:

```tsx
// src/app/(app)/account/reports/[id]/page.tsx
import { notFound } from 'next/navigation'
import { asaasServer } from '@bunyaan/asaas/server'
import { RichText } from '@/components/RichText'
import { ReportAttachments } from '@/components/ReportAttachments'

interface ReportPageProps {
  params: { id: string }
}

export default async function ReportPage({ params }: ReportPageProps) {
  const user = await asaasServer.auth.getCurrentUser()
  
  if (!user) {
    return notFound()
  }

  const payload = await asaasServer.getPayload()
  
  try {
    const report = await payload.findByID({
      collection: 'patient-reports',
      id: params.id,
    })

    // Verify this report belongs to the current user
    const patientId = typeof report.patient === 'string' 
      ? report.patient 
      : report.patient.id
    
    if (patientId !== user.id || report.status !== 'published') {
      return notFound()
    }

    return (
      <main className="report-detail">
        <header className="report-header">
          <h1>{report.title}</h1>
          <div className="report-meta">
            <span className="report-type">{report.reportType}</span>
            <span className="report-date">
              {new Date(report.reportDate).toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}
            </span>
          </div>
        </header>

        <article className="report-body">
          <RichText content={report.content} />
        </article>

        <ReportAttachments reportId={report.id} />

        <footer className="report-footer">
          <a href="/account" className="back-link">
            ← Back to My Account
          </a>
        </footer>
      </main>
    )
  } catch (error) {
    return notFound()
  }
}
```

## Testing the Block

1. **Create test data**:
   - Log in as admin
   - Create 3-5 patient reports for a test patient
   - Publish them

2. **View as patient**:
   - Log in as the test patient
   - Navigate to My Account
   - Verify the reports list appears
   - Click a report to view details

3. **Test empty state**:
   - Create a patient with no reports
   - Log in as that patient
   - Verify the empty message displays

## Summary

You've created:

- ✅ Patient Reports Block component
- ✅ Block configuration for page builder
- ✅ Registered block with Asaas
- ✅ Added block to My Account page
- ✅ Report detail page for viewing full reports

## What's Next?

In [Lesson 18: Custom Header](./18-custom-header.md), you'll create a custom header component for the clinic website.

---

**Checkpoint**: Visit the My Account page as a patient and verify the reports list displays correctly.
