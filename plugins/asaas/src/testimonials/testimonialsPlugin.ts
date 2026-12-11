import type { Plugin, Field, CollectionConfig } from 'payload'
import { randomBytes } from 'crypto'

/**
 * Customizes the `social-testimonials` collection:
 * 1. Enhances review workflow status:
 *    - 'invited': Invitation sent to recipient, awaiting user submission.
 *    - 'pending': User submitted form, waiting for Admin review & approval.
 *    - 'accepted': Approved by Admin, eligible to be published on the website.
 *    - 'rejected': Rejected by Admin.
 * 2. Adds `invitationMessage` (admin's note to user in the invitation email).
 * 3. Adds `testimonialSubmittedDate` to record the exact submission timestamp.
 * 4. Adds beforeChange validation so empty or unsubmitted invitations cannot be approved.
 * 5. Auto-resolves admin dashboard alerts on review or deletion.
 */
export const testimonialsPlugin: Plugin = (incomingConfig) => {
  const collections = (incomingConfig.collections || []).map((collection): CollectionConfig => {
    if (collection.slug !== 'social-testimonials') {
      return collection
    }

    const existingFields = [...(collection.fields || [])]

    // 1. Enhanced 4-state status field
    const statusField: Field = {
      name: 'status',
      type: 'select',
      defaultValue: 'invited',
      index: true,
      admin: {
        position: 'sidebar',
        description: 'Review workflow: Invited -> Pending (User submitted) -> Approved / Rejected',
      },
      options: [
        {
          label: 'Invited (Awaiting User Submission)',
          value: 'invited',
        },
        {
          label: 'Pending Approval (Submitted by User)',
          value: 'pending',
        },
        {
          label: 'Approved (Published on Website)',
          value: 'accepted',
        },
        {
          label: 'Rejected',
          value: 'rejected',
        },
      ],
    }

    // 2. Personal invitation message from admin
    const invitationMessageField: Field = {
      name: 'invitationMessage',
      type: 'textarea',
      admin: {
        description:
          'Personal invitation message included in the email sent to the user. (This is NOT the testimonial itself).',
      },
    }

    // 3. Testimonial submission timestamp
    const testimonialSubmittedDateField: Field = {
      name: 'testimonialSubmittedDate',
      type: 'date',
      admin: {
        readOnly: true,
        position: 'sidebar',
        description: 'Timestamp when the user submitted the testimonial form.',
      },
    }

    // Map existing fields to replace or enhance them
    const updatedFields: Field[] = (existingFields as any[]).map((field): any => {
      if ('name' in field) {
        if (field.name === 'status') {
          return statusField
        }
        if (field.name === 'testimonial') {
          return {
            ...field,
            admin: {
              ...field.admin,
              description:
                'The actual testimonial text submitted by the user. Must be approved before publishing on the website.',
            },
          }
        }
        if (field.name === 'firstName') {
          return {
            ...field,
            admin: {
              ...field.admin,
              description: 'Author first name submitted by the user.',
            },
          }
        }
        if (field.name === 'invitedEmail') {
          return {
            ...field,
            admin: {
              ...field.admin,
              description: 'Email address to send the testimonial invitation to.',
            },
          }
        }
        if (field.name === 'featured') {
          return {
            ...field,
            admin: {
              ...field.admin,
              description:
                'Display this testimonial on the website (only applies to Approved testimonials).',
            },
          }
        }
      }
      return field
    })

    // Insert invitationMessage after invitedEmail if not present
    if (!updatedFields.some((f) => 'name' in f && f.name === 'invitationMessage')) {
      const emailIdx = updatedFields.findIndex(
        (f) => 'name' in f && f.name === 'invitedEmail',
      )
      if (emailIdx !== -1) {
        updatedFields.splice(emailIdx + 1, 0, invitationMessageField)
      } else {
        updatedFields.push(invitationMessageField)
      }
    }

    // Insert testimonialSubmittedDate if not present
    if (!updatedFields.some((f) => 'name' in f && f.name === 'testimonialSubmittedDate')) {
      updatedFields.push(testimonialSubmittedDateField)
    }

    // Guard beforeChange hook:
    // - Default status to 'invited' on creation
    // - Generate cryptographic uniqueCode if missing
    // - Set invitationSentDate on creation
    // - Prevent approving an empty testimonial
    const existingBeforeChange = collection.hooks?.beforeChange || []
    const customBeforeChange = [
      ...existingBeforeChange,
      ({ data, operation }: any) => {
        if (operation === 'create') {
          if (!data.status) {
            data.status = 'invited'
          }
          if (!data.uniqueCode) {
            data.uniqueCode = randomBytes(16).toString('hex')
          }
          if (!data.invitationSentDate) {
            data.invitationSentDate = new Date().toISOString()
          }
        }

        // Prevent admin from marking as accepted/approved if no testimonial text exists
        if (data.status === 'accepted') {
          if (!data.testimonial || !data.testimonial.trim()) {
            throw new Error(
              'Cannot approve an empty testimonial. The user must submit their testimonial first, or testimonial text must be provided.',
            )
          }
          if (!data.testimonialAcceptedDate) {
            data.testimonialAcceptedDate = new Date().toISOString()
          }
        }

        return data
      },
    ]

    // Auto-resolve dashboard alerts when testimonial is reviewed or deleted
    const existingAfterChange = collection.hooks?.afterChange || []
    const customAfterChange = [
      ...existingAfterChange,
      async ({ doc, previousDoc, operation, req }: any) => {
        try {
          if (
            operation === 'update' &&
            previousDoc?.status === 'pending' &&
            doc.status !== 'pending'
          ) {
            const { resolveAlerts } = await import('@bunyaan/payload-realtime')
            await resolveAlerts(req.payload, collection.slug, doc.id)
          }
        } catch (error) {
          req.payload?.logger?.error?.(
            `[Testimonials Hook] Failed to resolve alert for testimonial ${doc.id}: ${error}`,
          )
        }
        return doc
      },
    ]

    const existingAfterDelete = collection.hooks?.afterDelete || []
    const customAfterDelete = [
      ...existingAfterDelete,
      async ({ id, req }: any) => {
        try {
          const { resolveAlerts } = await import('@bunyaan/payload-realtime')
          await resolveAlerts(req.payload, collection.slug, id)
        } catch (error) {
          req.payload?.logger?.error?.(
            `[Testimonials Hook] Failed to resolve alert on delete for testimonial ${id}: ${error}`,
          )
        }
      },
    ]

    return {
      ...collection,
      admin: {
        ...collection.admin,
        defaultColumns: [
          'invitedEmail',
          'firstName',
          'status',
          'rating',
          'featured',
          'testimonialSubmittedDate',
          'invitationSentDate',
        ],
      },
      hooks: {
        ...collection.hooks,
        beforeChange: customBeforeChange,
        afterChange: customAfterChange,
        afterDelete: customAfterDelete,
      },
      fields: updatedFields,
    }
  })

  return {
    ...incomingConfig,
    collections,
  }
}

export default testimonialsPlugin

