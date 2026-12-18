# Lesson 15: Patient Reports Collection

Create a custom collection for patient medical reports with rich text content and automatic email notifications.

## Learning Objectives

- Create a custom Payload collection from scratch
- Add a rich text editor for report content
- Configure custom collection icons
- Set up automatic notifications on publish

## Prerequisites

- Completed previous lessons
- Understanding of Payload collections
- Admin panel access

## Overview

We'll build a **Patient Reports** collection that allows clinic staff to:

1. Write detailed reports using a rich text editor
2. Associate reports with specific patients
3. Automatically notify patients when reports are published

## Step 1: Create the Collection File

Create a new collection for patient reports:

```typescript
// src/collections/PatientReports.ts
import { CollectionConfig } from 'payload/types'

export const PatientReports: CollectionConfig = {
  slug: 'patient-reports',
  labels: {
    singular: 'Patient Report',
    plural: 'Patient Reports',
  },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'patient', 'status', 'createdAt'],
    group: 'Clinic',
    // Custom icon for the collection
    custom: {
      icon: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
        <polyline points="14 2 14 8 20 8"/>
        <line x1="16" y1="13" x2="8" y2="13"/>
        <line x1="16" y1="17" x2="8" y2="17"/>
        <polyline points="10 9 9 9 8 9"/>
      </svg>`,
    },
  },
  access: {
    // Admins can do everything
    create: ({ req: { user } }) => user?.role === 'admin',
    update: ({ req: { user } }) => user?.role === 'admin',
    delete: ({ req: { user } }) => user?.role === 'admin',
    // Patients can only read their own reports
    read: ({ req: { user } }) => {
      if (!user) return false
      if (user.role === 'admin') return true
      // Patients can only see their own published reports
      return {
        and: [
          { patient: { equals: user.id } },
          { status: { equals: 'published' } },
        ],
      }
    },
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      required: true,
      admin: {
        description: 'Report title (e.g., "Annual Checkup Results")',
      },
    },
    {
      name: 'patient',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      filterOptions: {
        role: { equals: 'patient' },
      },
      admin: {
        description: 'Select the patient this report is for',
      },
    },
    {
      name: 'reportDate',
      type: 'date',
      required: true,
      defaultValue: () => new Date().toISOString(),
      admin: {
        date: {
          pickerAppearance: 'dayOnly',
          displayFormat: 'MMMM d, yyyy',
        },
      },
    },
    {
      name: 'reportType',
      type: 'select',
      required: true,
      options: [
        { label: 'Lab Results', value: 'lab-results' },
        { label: 'Consultation Notes', value: 'consultation' },
        { label: 'Imaging Report', value: 'imaging' },
        { label: 'Prescription', value: 'prescription' },
        { label: 'Follow-up Summary', value: 'follow-up' },
        { label: 'Other', value: 'other' },
      ],
    },
    {
      name: 'content',
      type: 'richText',
      required: true,
      admin: {
        description: 'Write the full report content here',
      },
    },
    {
      name: 'summary',
      type: 'textarea',
      admin: {
        description: 'Brief summary for the patient (shown in notifications)',
      },
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'draft',
      options: [
        { label: 'Draft', value: 'draft' },
        { label: 'Published', value: 'published' },
      ],
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'publishedAt',
      type: 'date',
      admin: {
        position: 'sidebar',
        readOnly: true,
        condition: (data) => data?.status === 'published',
      },
    },
    {
      name: 'notificationSent',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        position: 'sidebar',
        readOnly: true,
        description: 'Email notification sent to patient',
      },
    },
  ],
  hooks: {
    beforeChange: [
      async ({ data, originalDoc }) => {
        // Set publishedAt when status changes to published
        if (data.status === 'published' && originalDoc?.status !== 'published') {
          data.publishedAt = new Date().toISOString()
        }
        return data
      },
    ],
    afterChange: [
      async ({ doc, previousDoc, req }) => {
        // Send notification when report is published for the first time
        if (
          doc.status === 'published' &&
          previousDoc?.status !== 'published' &&
          !doc.notificationSent
        ) {
          try {
            // Get patient details
            const patient = await req.payload.findByID({
              collection: 'users',
              id: typeof doc.patient === 'string' ? doc.patient : doc.patient.id,
            })

            if (patient?.email) {
              // Send notification email
              await req.payload.sendEmail({
                to: patient.email,
                subject: `New Report Available: ${doc.title}`,
                html: `
                  <h1>Your Report is Ready</h1>
                  <p>Dear ${patient.firstName || 'Patient'},</p>
                  <p>A new report has been added to your account:</p>
                  <p><strong>${doc.title}</strong></p>
                  ${doc.summary ? `<p>${doc.summary}</p>` : ''}
                  <p>Report Date: ${new Date(doc.reportDate).toLocaleDateString()}</p>
                  <p>
                    <a href="${process.env.NEXT_PUBLIC_SITE_URL}/account/reports/${doc.id}">
                      View Your Report
                    </a>
                  </p>
                  <p>If you have any questions, please contact our clinic.</p>
                `,
              })

              // Mark notification as sent
              await req.payload.update({
                collection: 'patient-reports',
                id: doc.id,
                data: { notificationSent: true },
              })

              req.payload.logger.info(
                `Report notification sent to ${patient.email} for report ${doc.id}`
              )
            }
          } catch (error) {
            req.payload.logger.error('Failed to send report notification:', error)
          }
        }
      },
    ],
  },
}
```

## Step 2: Register the Collection

Add the collection to your Payload config:

```typescript
// src/payload.config.ts
import { buildConfig } from 'payload/config'
import { asaasConfig } from '@asaas/core'
import { PatientReports } from './collections/PatientReports'

export default buildConfig({
  ...asaasConfig({
    // ... other config
  }),
  collections: [
    PatientReports,
    // ... other collections
  ],
})
```

## Step 3: Understanding the Collection Structure

### Fields Breakdown

| Field | Type | Purpose |
|-------|------|---------|
| `title` | text | Report name/title |
| `patient` | relationship | Links to patient user |
| `reportDate` | date | Date of the report |
| `reportType` | select | Categorizes the report |
| `content` | richText | Full report content |
| `summary` | textarea | Brief summary for notifications |
| `status` | select | Draft or Published |
| `publishedAt` | date | Auto-set when published |
| `notificationSent` | checkbox | Tracks if email was sent |

### Access Control

The access rules ensure:

- **Admins**: Full access to all reports
- **Patients**: Can only read their own published reports
- **Anonymous**: No access

### Automatic Notifications

The `afterChange` hook handles notifications:

1. Detects when status changes to "published"
2. Fetches the patient's email
3. Sends a formatted notification email
4. Marks `notificationSent` to prevent duplicate emails

## Step 4: Test the Collection

### Create a Test Report

1. Open admin panel → **Clinic** → **Patient Reports**
2. Click **Create New**
3. Fill in the fields:
   - **Title**: "Annual Checkup Results - 2024"
   - **Patient**: Select a test patient
   - **Report Date**: Today's date
   - **Report Type**: Lab Results
   - **Content**: Write sample report content
   - **Summary**: "Your annual checkup results are normal."
   - **Status**: Keep as Draft

4. Click **Save**

### Publish and Trigger Notification

1. Change **Status** to "Published"
2. Click **Save**
3. Check the patient's email inbox
4. Verify "Notification Sent" checkbox is now checked

## Step 5: Rich Text Editor Features

The `richText` field provides a full-featured editor:

- **Formatting**: Bold, italic, underline, strikethrough
- **Headings**: H1 through H6
- **Lists**: Ordered and unordered
- **Links**: External and internal links
- **Tables**: For lab results data
- **Code blocks**: For technical information

### Example Report Content

```markdown
## Lab Results Summary

**Test Date:** March 15, 2024
**Ordering Physician:** Dr. Smith

### Blood Work Results

| Test | Result | Reference Range | Status |
|------|--------|-----------------|--------|
| Hemoglobin | 14.2 g/dL | 12.0-17.5 g/dL | Normal |
| White Blood Cells | 7,500 /μL | 4,500-11,000 /μL | Normal |
| Platelets | 250,000 /μL | 150,000-400,000 /μL | Normal |

### Notes

All results are within normal ranges. Continue current health regimen.

**Follow-up:** Schedule next checkup in 12 months.
```

## Customizing the Email Template

For more sophisticated emails, create a dedicated email template:

```typescript
// src/email/templates/report-ready.tsx
import { Html, Body, Container, Heading, Text, Link, Button } from '@react-email/components'

interface ReportReadyEmailProps {
  patientName: string
  reportTitle: string
  reportSummary?: string
  reportDate: string
  reportUrl: string
}

export const ReportReadyEmail = ({
  patientName,
  reportTitle,
  reportSummary,
  reportDate,
  reportUrl,
}: ReportReadyEmailProps) => (
  <Html>
    <Body style={{ fontFamily: 'Arial, sans-serif' }}>
      <Container>
        <Heading>Your Report is Ready</Heading>
        <Text>Dear {patientName},</Text>
        <Text>
          A new report has been added to your account:
        </Text>
        <Text style={{ fontWeight: 'bold', fontSize: '18px' }}>
          {reportTitle}
        </Text>
        {reportSummary && <Text>{reportSummary}</Text>}
        <Text>Report Date: {reportDate}</Text>
        <Button
          href={reportUrl}
          style={{
            backgroundColor: '#0066cc',
            color: 'white',
            padding: '12px 24px',
            borderRadius: '4px',
            textDecoration: 'none',
          }}
        >
          View Your Report
        </Button>
        <Text style={{ marginTop: '24px', color: '#666' }}>
          If you have any questions about this report, please contact our clinic.
        </Text>
      </Container>
    </Body>
  </Html>
)
```

## Summary

You've created:

- ✅ Patient Reports collection with custom icon
- ✅ Rich text editor for detailed report content
- ✅ Proper access control (admins write, patients read own)
- ✅ Automatic email notifications on publish
- ✅ Draft/Published workflow

## What's Next?

In [Lesson 16: Report Media Collection](./16-report-media.md), you'll create a media collection for attaching files to reports.

---

**Checkpoint**: Create a test report and verify the notification email is sent when you publish it.
