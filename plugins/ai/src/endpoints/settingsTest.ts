import type { Endpoint, PayloadRequest } from 'payload'
import { z } from 'zod'
import { probeProvider } from '../providers/probe.service'

const settingsTestBodySchema = z.object({
  providerId: z.string(),
  modelId: z.string(),
  apiKey: z.string().optional(),
  baseUrl: z.string().optional(),
})

const handler = async (req: PayloadRequest): Promise<Response> => {
  if (!req.user) {
    return Response.json({ error: 'Not authenticated' }, { status: 401 })
  }

  let body: z.infer<typeof settingsTestBodySchema>
  try {
    // PayloadRequest extends Partial<Request>, so json() may be typed as optional.
    // At runtime Payload always provides it; the non-null assertion is safe here.
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    const raw = await req.json!()
    body = settingsTestBodySchema.parse(raw)
  } catch {
    return Response.json({ error: 'Invalid request body' }, { status: 400 })
  }

  const result = await probeProvider(req.payload, {
    providerId: body.providerId,
    modelId: body.modelId,
    apiKey: body.apiKey,
    baseUrl: body.baseUrl,
  })

  return Response.json(result)
}

export const settingsTestEndpoint: Endpoint = {
  path: '/ai/settings/test',
  method: 'post',
  handler,
}
