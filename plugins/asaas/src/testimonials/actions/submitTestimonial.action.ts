'use server'

import { revalidateTag } from 'next/cache'
import { getResolvedPayload } from '@/core/utils/getResolvedPayload'
import { notifyAdminOnTestimonialSubmitted } from './notifyAdminTestimonial'

export type SubmitTestimonialResult = {
  success: boolean
  message: string
}

export async function submitTestimonialAction(formData: FormData): Promise<SubmitTestimonialResult> {
  try {
    const uniqueCode = formData.get('uniqueCode') as string | null
    const firstName = formData.get('firstName') as string | null
    const ratingRaw = formData.get('rating') as string | null
    const testimonial = formData.get('testimonial') as string | null
    const photoFile = formData.get('photo') as File | null

    if (!uniqueCode || !uniqueCode.trim()) {
      return {
        success: false,
        message: 'Invalid or missing invitation code. Please use the link provided in your email.',
      }
    }

    if (!firstName || !firstName.trim()) {
      return {
        success: false,
        message: 'Please provide your first name.',
      }
    }

    const rating = Number(ratingRaw)
    if (isNaN(rating) || rating < 1 || rating > 5) {
      return {
        success: false,
        message: 'Please select a rating between 1 and 5 stars.',
      }
    }

    if (!testimonial || !testimonial.trim()) {
      return {
        success: false,
        message: 'Please write your testimonial before submitting.',
      }
    }

    const payload = await getResolvedPayload()

    // Find the testimonial invitation by uniqueCode in social-testimonials
    const collectionSlug = 'social-testimonials'
    const existing = await payload.find({
      collection: collectionSlug as any,
      where: {
        uniqueCode: {
          equals: uniqueCode.trim(),
        },
      },
      limit: 1,
      overrideAccess: true,
    }).catch(() => null)

    if (!existing || !existing.docs || existing.docs.length === 0) {
      return {
        success: false,
        message: 'Invalid or expired invitation link. Please check your email for the correct link.',
      }
    }

    const existingDoc = existing.docs[0] as any

    // Prevent re-submitting an already submitted testimonial
    if (existingDoc.testimonialSubmittedDate) {
      return {
        success: false,
        message: 'This testimonial has already been submitted.',
      }
    }

    let photoId: string | null = null

    // Handle photo upload if a valid image was selected
    if (photoFile && photoFile.size > 0 && typeof photoFile.name === 'string') {
      const allowedMimes = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg', 'image/gif']
      if (!allowedMimes.includes(photoFile.type)) {
        return {
          success: false,
          message: 'Unsupported image format. Please upload a JPG, PNG, or WebP image.',
        }
      }

      if (photoFile.size > 10 * 1024 * 1024) {
        return {
          success: false,
          message: 'Image exceeds the maximum allowed size of 10MB.',
        }
      }

      try {
        const fileBuffer = Buffer.from(await photoFile.arrayBuffer())
        // Try review-media first, fallback to media
        let mediaCollection = 'review-media'
        let mediaDoc = await payload.create({
          collection: mediaCollection as any,
          file: {
            data: fileBuffer,
            mimetype: photoFile.type,
            name: photoFile.name,
            size: photoFile.size,
          },
          data: {
            alt: `Testimonial photo from ${firstName.trim()}`,
          },
          overrideAccess: true,
        }).catch(async () => {
          mediaCollection = 'media'
          return payload.create({
            collection: mediaCollection as any,
            file: {
              data: fileBuffer,
              mimetype: photoFile.type,
              name: photoFile.name,
              size: photoFile.size,
            },
            data: {
              alt: `Testimonial photo from ${firstName.trim()}`,
            },
            overrideAccess: true,
          })
        })

        if (mediaDoc?.id) {
          photoId = String(mediaDoc.id)
        }
      } catch (uploadError) {
        console.error('Error uploading testimonial photo:', uploadError)
        return {
          success: false,
          message: 'Failed to upload photo. Please try again or remove the image.',
        }
      }
    }

    const now = new Date().toISOString()

    // Update the testimonial document:
    // - Save author's name, rating, actual submitted testimonial, and uploaded photo
    // - Set status to 'pending' for Admin review and approval
    // - Record testimonialSubmittedDate so it is clearly marked as submitted
    await payload.update({
      collection: collectionSlug as any,
      id: existingDoc.id,
      data: {
        firstName: firstName.trim(),
        rating,
        testimonial: testimonial.trim(),
        ...(photoId ? { photo: photoId } : {}),
        status: 'pending', // Awaiting Admin review & approval
        testimonialSubmittedDate: now,
        testimonialAcceptedDate: null,
      },
      overrideAccess: true,
    })

    try {
      ;(revalidateTag as any)('testimonials')
    } catch {
      // Ignore if cache tag revalidation is unavailable
    }

    // Send email notification to admin email and create alert in admin dashboard
    await notifyAdminOnTestimonialSubmitted({
      payload,
      testimonialDocId: String(existingDoc.id),
      authorName: firstName.trim(),
      rating,
      testimonialText: testimonial.trim(),
      hasPhoto: Boolean(photoId),
      collectionSlug,
    })

    return {
      success: true,
      message: 'Your testimonial has been submitted successfully for review!',
    }
  } catch (err) {
    console.error('submitTestimonial error:', err)
    return {
      success: false,
      message: err instanceof Error ? err.message : 'An error occurred while submitting.',
    }
  }
}

