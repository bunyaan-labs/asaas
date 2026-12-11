import { APIError, type PayloadHandler, type PayloadRequest } from 'payload'
import { parseQuery } from '../utilities/parseQuery'
import type { SanitizedSocialConfig } from '../types'

export const submitTestimonialEndpoint = (sanitized: SanitizedSocialConfig): PayloadHandler => {
  return async (req: PayloadRequest) => {
    try {
      const { uniqueCode, firstName, rating, testimonial, photo } = (await req?.json?.()) ?? {}

      if (!uniqueCode || !firstName || !rating || !testimonial) {
        throw new APIError('Missing required fields', 400)
      }

      // Find the testimonial by uniqueCode
      const testimonials = await req.payload.find({
        collection: sanitized.collectionSlugs.testimonials as any,
        where: {
          uniqueCode: {
            equals: uniqueCode,
          },
        },
        limit: 1,
        overrideAccess: true,
      })

      if (!testimonials.docs || testimonials.docs.length === 0) {
        throw new APIError('Invalid or expired invitation code', 404)
      }

      const existingTestimonial = testimonials.docs[0] as any

      if (existingTestimonial.testimonialAcceptedDate) {
        throw new APIError('This testimonial has already been submitted', 400)
      }

      // Validate rating
      const { max, step } = sanitized.rating
      const numRating = Number(rating)
      if (isNaN(numRating) || numRating < step || numRating > max || numRating % step !== 0) {
        throw new APIError('Invalid rating value', 400)
      }

      const updateData: any = {
        firstName,
        rating: numRating,
        testimonial,
        testimonialAcceptedDate: new Date().toISOString(),
      }

      if (photo && sanitized.mediaEnabled && sanitized.reviewMedia?.uploadCollection) {
        updateData.photo = photo
      }

      const updated = await req.payload.update({
        collection: sanitized.collectionSlugs.testimonials as any,
        id: existingTestimonial.id,
        data: updateData,
        overrideAccess: true,
      })

      return Response.json({ success: true, doc: updated })
    } catch (err: any) {
      const status = err.status || 500
      return Response.json({ error: err.message || 'Internal Server Error' }, { status })
    }
  }
}

export const getTestimonialsEndpoint = (sanitized: SanitizedSocialConfig): PayloadHandler => {
  return async (req: PayloadRequest) => {
    try {
      const q = parseQuery(req)
      const featuredOnly = q.featured === 'true'
      const limit = parseInt(q.limit || '3', 10)

      const where: any = {}
      if (featuredOnly) {
        where.featured = { equals: true }
      }
      // Only get accepted ones
      where.status = { equals: 'accepted' }

      const testimonials = await req.payload.find({
        collection: sanitized.collectionSlugs.testimonials as any,
        where,
        limit,
        overrideAccess: true,
        sort: '-testimonialAcceptedDate',
      })

      return Response.json({ docs: testimonials.docs })
    } catch (err: any) {
      const status = err.status || 500
      return Response.json({ error: err.message || 'Internal Server Error' }, { status })
    }
  }
}
