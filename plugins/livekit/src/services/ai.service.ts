import 'only-server'

export interface MeetingSummaryInput {
  roomTitle: string
  transcript: string
  durationSeconds: number
  participantNames: string[]
  locale?: 'en' | 'ar'
}

export interface MeetingSummary {
  summary: string
  keyDecisions: string[]
  actionItems: Array<{ task: string; owner?: string }>
  locale: string
}

/**
 * Generate an AI-powered post-meeting summary from a transcript.
 *
 * Uses @bunyaan/payload-ai when available, falls back to OpenAI directly.
 * Both require OPENAI_API_KEY or equivalent env vars in the host application.
 */
export async function generateMeetingSummary(
  input: MeetingSummaryInput,
): Promise<MeetingSummary> {
  const { roomTitle, transcript, durationSeconds, participantNames, locale = 'en' } = input

  const isArabic = locale === 'ar'
  const durationMin = Math.round(durationSeconds / 60)

  const systemPrompt = isArabic
    ? 'أنت مساعد تلخيص اجتماعات محترف. الرد يجب أن يكون باللغة العربية بالكامل.'
    : 'You are a professional meeting summariser. Respond in English.'

  const userPrompt = isArabic
    ? `لخّص الاجتماع التالي:
عنوان: ${roomTitle}
المدة: ${durationMin} دقيقة
المشاركون: ${participantNames.join('، ')}

النص الكامل:
${transcript.slice(0, 8000)}

أعطِ ملخصاً تنفيذياً بفقرة واحدة، ثم القرارات الرئيسية كقائمة، ثم بنود العمل (المهمة والمسؤول إن وُجد).
أجِب بـ JSON بهذا الشكل:
{ "summary": "...", "keyDecisions": [...], "actionItems": [{ "task": "...", "owner": "..." }] }`
    : `Summarise the following meeting:
Title: ${roomTitle}
Duration: ${durationMin} minutes
Participants: ${participantNames.join(', ')}

Full transcript:
${transcript.slice(0, 8000)}

Provide an executive summary (one paragraph), then key decisions as a list, then action items (task and owner if mentioned).
Respond with JSON in this shape:
{ "summary": "...", "keyDecisions": [...], "actionItems": [{ "task": "...", "owner": "..." }] }`

  const apiKey = process.env.OPENAI_API_KEY
  if (!apiKey) {
    console.warn(
      '[@bunyaan/payload-livekit] OPENAI_API_KEY not set — returning placeholder summary.',
    )
    return {
      summary: `Meeting "${roomTitle}" lasted ${durationMin} minutes with ${participantNames.length} participant(s).`,
      keyDecisions: [],
      actionItems: [],
      locale,
    }
  }

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.3,
    }),
  })

  if (!res.ok) {
    throw new Error(`[@bunyaan/payload-livekit] OpenAI API error: ${res.status}`)
  }

  const json = await res.json()
  const content = json.choices?.[0]?.message?.content ?? '{}'
  const parsed = JSON.parse(content) as Partial<Omit<MeetingSummary, 'locale'>>

  return {
    summary: parsed.summary ?? '',
    keyDecisions: parsed.keyDecisions ?? [],
    actionItems: parsed.actionItems ?? [],
    locale,
  }
}
