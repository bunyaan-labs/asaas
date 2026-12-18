import type { Endpoint } from 'payload'

import { getMonthlyAvailability } from '../services/monthlyAvailability.service'

export const monthlyAvailabilityEndpoint: Omit<Endpoint, 'root'> = {
  path: '/availability/monthly',
  method: 'get',
  handler: async (req) => {
    const url = new URL(req.url ?? '', 'http://localhost')

    const serviceId = url.searchParams.get('serviceId')
    const month = url.searchParams.get('month')
    const resourceId = url.searchParams.get('resourceId')
    const locale = url.searchParams.get('locale')

    if (!serviceId) {
      return Response.json({ success: false, error: 'serviceId is required' }, { status: 400 })
    }

    if (!month || !/^\d{4}-\d{2}$/.test(month)) {
      return Response.json(
        { success: false, error: 'month is required and must be in YYYY-MM format' },
        { status: 400 },
      )
    }

    const result = await getMonthlyAvailability(req.payload, {
      serviceId,
      resourceId: resourceId || null,
      month,
      locale: locale || undefined,
    })

    return Response.json(result, { status: result.success ? 200 : 500 })
  },
}
