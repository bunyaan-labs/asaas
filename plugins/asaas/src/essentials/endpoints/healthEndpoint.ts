import type { Endpoint } from 'payload'

export const healthEndpoint: Omit<Endpoint, 'root'> = {
  path: '/health',
  method: 'get',
  handler: async () => {
    return Response.json(
      {
        status: 'ok',
        timestamp: new Date().toISOString(),
      },
      {
        status: 200,
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate',
        },
      },
    )
  },
}
