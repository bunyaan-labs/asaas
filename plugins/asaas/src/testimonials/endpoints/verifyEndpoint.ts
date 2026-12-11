import type { Endpoint, PayloadRequest } from 'payload'

export const verifyTestimonialEndpoint: Omit<Endpoint, 'root'> = {
  path: '/testimonials/verify',
  method: 'get',
  handler: async (req: PayloadRequest) => {
    try {
      const url = new URL(req.url || '', 'http://localhost')
      const code = url.searchParams.get('code')?.trim()

      if (!code) {
        return Response.json({ valid: false, reason: 'missing_code' }, { status: 400 })
      }

      const result = await req.payload.find({
        collection: 'social-testimonials' as any,
        where: {
          uniqueCode: {
            equals: code,
          },
        },
        limit: 1,
        overrideAccess: true,
      }).catch(() => null)

      if (!result || !result.docs || result.docs.length === 0) {
        return Response.json({ valid: false, reason: 'not_found' }, { status: 200 })
      }

      const doc = result.docs[0] as any
      const alreadySubmitted = Boolean(doc.testimonialSubmittedDate)

      return Response.json(
        {
          valid: true,
          alreadySubmitted,
          firstName: doc.firstName || '',
          invitationMessage: doc.invitationMessage || '',
        },
        { status: 200 },
      )
    } catch (err: any) {
      req.payload?.logger?.error?.(`[testimonials] Verify endpoint error: ${err?.message || err}`)
      return Response.json({ valid: false, reason: 'server_error' }, { status: 500 })
    }
  },
}

