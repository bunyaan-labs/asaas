import { randomBytes } from 'crypto'
import type { CollectionConfig, Field } from 'payload'

import type { SanitizedSocialConfig } from '../types'

export const createTestimonialsCollection = (
  sanitized: SanitizedSocialConfig,
): CollectionConfig => {
  const fields: Field[] = [
    {
      name: 'invitedEmail',
      type: 'email',
      required: true,
      admin: {
        description: 'The email address to send the invitation to.',
      },
      access: {
        read: ({ req }) => sanitized.isAdmin({ req }),
      },
    },
    {
      name: 'uniqueCode',
      type: 'text',
      admin: {
        readOnly: true,
      },
      index: true,
      access: {
        read: ({ req }) => sanitized.isAdmin({ req }),
      },
    },
    {
      name: 'firstName',
      type: 'text',
      maxLength: 100,
    },
    {
      name: 'rating',
      type: 'number',
      min: sanitized.rating.step,
      max: sanitized.rating.max,
    },
    {
      name: 'testimonial',
      type: 'textarea',
      maxLength: 10_000,
    },
    {
      name: 'featured',
      type: 'checkbox',
      defaultValue: false,
    },
    {
      name: 'status',
      type: 'select',
      admin: {
        position: 'sidebar',
      },
      defaultValue: 'pending',
      index: true,
      options: [
        { label: 'Pending', value: 'pending' },
        { label: 'Accepted', value: 'accepted' },
        { label: 'Rejected', value: 'rejected' },
      ],
      access: {
        update: ({ req }) => sanitized.isAdmin({ req }),
      },
    },
    {
      name: 'invitationSentDate',
      type: 'date',
      admin: {
        readOnly: true,
      },
    },
    {
      name: 'testimonialAcceptedDate',
      type: 'date',
      admin: {
        readOnly: true,
      },
    },
  ]

  if (sanitized.reviewMedia?.uploadCollection) {
    fields.push({
      name: 'photo',
      type: 'upload',
      relationTo: sanitized.reviewMedia.uploadCollection as any,
    })
  }

  return {
    slug: sanitized.collectionSlugs?.testimonials || 'testimonials',
    admin: {
      useAsTitle: 'invitedEmail',
      group: sanitized.adminGroup,
      defaultColumns: [
        'invitedEmail',
        'firstName',
        'status',
        'featured',
        'rating',
        'invitationSentDate',
        'testimonialAcceptedDate',
      ],
    },
    access: {
      read: async ({ req }) => {
        if (await sanitized.isAdmin({ req })) {
          return true
        }
        return { status: { equals: 'accepted' } }
      },
      create: ({ req }) => sanitized.isAdmin({ req }),
      update: ({ req }) => sanitized.isAdmin({ req }),
      delete: ({ req }) => sanitized.isAdmin({ req }),
    },
    hooks: {
      beforeChange: [
        ({ data, operation }) => {
          if (operation === 'create') {
            if (!data.uniqueCode) {
              data.uniqueCode = randomBytes(16).toString('hex')
            }
            if (!data.invitationSentDate) {
              data.invitationSentDate = new Date().toISOString()
            }
          } else if (operation === 'update') {
            if (!data.uniqueCode) {
              throw new Error('A valid invitation code (uniqueCode) is required.')
            }
          }
          return data
        },
      ],
      afterChange: [
        async ({ doc, operation, req }) => {
          if (operation === 'create' && doc.invitedEmail) {
            // Generate link and send email
            let link = ''
            if (sanitized.testimonialFormUrl) {
              const url = new URL(sanitized.testimonialFormUrl)
              url.searchParams.set('code', doc.uniqueCode)
              link = url.toString()
            } else {
              const getHeader = (name: string): string | null => {
                if (typeof (req.headers as any)?.get === 'function')
                  return (req.headers as any).get(name)
                const val =
                  (req.headers as any)?.[name] || (req.headers as any)?.[name?.toLowerCase?.()]
                return Array.isArray(val) ? val[0] : val || null
              }
              const forwardedHost = getHeader('x-forwarded-host')
              const host = forwardedHost || getHeader('host') || (req as any).host
              const forwardedProto = getHeader('x-forwarded-proto')
              const proto =
                forwardedProto ||
                (req as any).protocol ||
                (host && !host.startsWith('localhost') && !host.startsWith('127.0.0.1')
                  ? 'https'
                  : 'http')

              let origin = ''
              if (host) {
                const cleanHost = String(host).split(',')[0].trim()
                const cleanProto = String(proto).split(',')[0].trim().replace(/:+$/, '')
                origin = `${cleanProto}://${cleanHost}`
              } else {
                const envUrl =
                  process.env.NEXT_PUBLIC_SERVER_URL || process.env.PAYLOAD_PUBLIC_SERVER_URL
                if (envUrl) {
                  const isLocalhost = envUrl.includes('localhost') || envUrl.includes('127.0.0.1')
                  if (process.env.NODE_ENV === 'production' && isLocalhost) {
                    origin = process.env.VERCEL_PROJECT_PRODUCTION_URL
                      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
                      : process.env.VERCEL_URL
                        ? `https://${process.env.VERCEL_URL}`
                        : envUrl.replace(/\/+$/, '')
                  } else {
                    origin = envUrl.replace(/\/+$/, '')
                  }
                } else if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
                  origin = `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
                } else if (process.env.VERCEL_URL) {
                  origin = `https://${process.env.VERCEL_URL}`
                }
              }
              link = `${(origin || 'http://localhost:3000').replace(/\/+$/, '')}/add-testimonial?code=${doc.uniqueCode}`
            }
            try {
              await req.payload.sendEmail({
                to: doc.invitedEmail,
                subject: 'You are invited to leave a testimonial',
                html: `<p>Please click <a href="${link}">here</a> to leave a testimonial.</p>`,
              })
            } catch (_) {
              req.payload.logger.error(
                `Failed to send testimonial invitation to ${doc.invitedEmail}`,
              )
            }
          }
        },
      ],
    },
    fields,
  }
}
