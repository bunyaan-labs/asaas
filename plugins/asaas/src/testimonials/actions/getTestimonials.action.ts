'use server'

import { unstable_cache } from 'next/cache'
import { getResolvedPayload } from '@/core/utils/getResolvedPayload'

export type TestimonialData = {
  id: string
  quote: string
  authorName: string
  authorRole?: string | null
  rating?: number | null
  avatar?: any
  createdAt?: string
}

async function fetchTestimonials(): Promise<TestimonialData[]> {
  try {
    const payload = await getResolvedPayload()

    // Query approved & featured testimonials from social-testimonials
    const result = await payload.find({
      collection: 'social-testimonials' as any,
      where: {
        and: [
          { status: { equals: 'accepted' } },
          { featured: { equals: true } },
          { testimonial: { exists: true } },
        ],
      },
      overrideAccess: true,
      sort: '-testimonialSubmittedDate',
      limit: 12,
      depth: 1,
    }).catch(() => null)

    if (!result || !result.docs) return []

    return (result.docs || [])
      .filter((doc: any) => {
        // Ensure there is actual testimonial text
        if (!doc.testimonial || !doc.testimonial.trim()) return false
        // Ensure it was actually submitted (or approved)
        const wasSubmitted = Boolean(doc.testimonialSubmittedDate || doc.testimonialAcceptedDate)
        return wasSubmitted
      })
      .map((doc: any) => ({
        id: String(doc.id),
        quote: doc.testimonial.trim(),
        authorName: doc.firstName?.trim() || 'Valued Customer',
        authorRole: doc.authorRole || null,
        rating: typeof doc.rating === 'number' ? doc.rating : null,
        avatar: doc.photo || null,
        createdAt: doc.testimonialSubmittedDate || doc.createdAt,
      }))
  } catch (error) {
    console.error('Error fetching testimonials:', error)
    return []
  }
}

export const getTestimonialsAction = unstable_cache(
  async () => fetchTestimonials(),
  ['testimonials'],
  {
    revalidate: 60,
    tags: ['testimonials'],
  },
)

