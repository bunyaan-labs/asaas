import type { Endpoint, PayloadRequest } from 'payload'
import { getProposalView } from '../trust/getProposalView.service'

const handler = async (req: PayloadRequest): Promise<Response> => {
  if (!req.user) {
    return Response.json({ error: 'Not authenticated' }, { status: 401 })
  }

  const rawId = req.routeParams?.['id']
  const id = Array.isArray(rawId) ? rawId[0] : rawId
  if (!id) {
    return Response.json({ error: 'Missing proposal id' }, { status: 400 })
  }

  try {
    const view = await getProposalView(req.payload, id)
    return Response.json({ ok: true, view })
  } catch (err) {
    return Response.json({ ok: false, error: String(err) }, { status: 404 })
  }
}

export const proposalsEndpoint: Endpoint = {
  path: '/ai/proposals/:id',
  method: 'get',
  handler,
}
