import 'only-server'

import { z } from 'zod'
import { generateText } from 'ai'
import type { Endpoint, PayloadRequest } from 'payload'
import { getAIPluginOptions } from '../plugin/options'
import { resolveModel } from '../providers/resolveModel.service'

const rewriteBodySchema = z.object({
  text: z.string().min(1).max(5000),
  action: z.enum(['rewrite', 'shorten', 'translate']),
  targetLocale: z.string().optional(),
  context: z.string().optional(),
})

function getSystemPrompt(action: string, targetLocale?: string): string {
  switch (action) {
    case 'rewrite':
      return 'You are a professional editor. Rewrite the provided text to improve clarity and flow while preserving the original meaning and tone. Return only the rewritten text, no commentary.'
    case 'shorten':
      return 'You are a concise editor. Shorten the provided text by at least 30% while preserving the key information. Return only the shortened text, no commentary.'
    case 'translate':
      return `You are a professional translator. Translate the provided text to ${targetLocale ?? 'the requested locale'}. Preserve formatting and tone. Return only the translated text, no commentary.`
    default:
      return 'Rewrite the provided text. Return only the result.'
  }
}

const handler = async (req: PayloadRequest): Promise<Response> => {
  if (!req.user) {
    return Response.json({ error: 'Not authenticated' }, { status: 401 })
  }

  const opts = getAIPluginOptions(req.payload)
  if (!opts.canUseAI(req.user)) {
    return Response.json({ error: 'Forbidden' }, { status: 403 })
  }

  let body: z.infer<typeof rewriteBodySchema>
  try {
    // PayloadRequest extends Partial<Request>, so json() may be typed as optional.
    // At runtime Payload always provides it; the non-null assertion is safe here.
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    const raw = await req.json!()
    body = rewriteBodySchema.parse(raw)
  } catch {
    return Response.json({ error: 'Invalid request body' }, { status: 400 })
  }

  try {
    const model = await resolveModel(req.payload, 'fast')
    const { text: result } = await generateText({
      model,
      system: getSystemPrompt(body.action, body.targetLocale),
      prompt: body.context
        ? `Context: ${body.context}\n\nText to ${body.action}:\n${body.text}`
        : body.text,
    })
    return Response.json({ result })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return Response.json({ error: message }, { status: 500 })
  }
}

export const rewriteEndpoint: Endpoint = {
  path: '/ai/rewrite',
  method: 'post',
  handler,
}
