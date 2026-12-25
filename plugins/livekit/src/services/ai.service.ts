import 'only-server'

export interface MeetingSummaryInput {
  roomTitle: string
  transcript: string
  durationSeconds: number
  participantNames: string[]
  locale?: 'en' | 'ar'
  /**
   * When true, redacts common email addresses and phone numbers before sending
   * the transcript to the external LLM provider.
   * @default false
   */
  redactPII?: boolean
  /**
   * Request timeout in milliseconds for the LLM API call.
   * @default 30000
   */
  timeoutMs?: number
}

export interface MeetingSummary {
  summary: string
  keyDecisions: string[]
  actionItems: Array<{ task: string; owner?: string }>
  locale: string
}

const EMAIL_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g
const PHONE_RE = /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?)\d{3,4}[\s.-]?\d{3,4}/g

/**
 * Redacts common PII patterns (emails and phone numbers) from transcript text.
 */
export function redactTranscriptPII(text: string): string {
  return text
    .replace(EMAIL_RE, '[REDACTED_EMAIL]')
    .replace(PHONE_RE, (match) => {
      const digits = match.replace(/\D/g, '')
      return digits.length >= 7 ? '[REDACTED_PHONE]' : match
    })
}

/**
 * Generate an AI-powered post-meeting summary from a transcript.
 */
export async function generateMeetingSummary(
  input: MeetingSummaryInput,
): Promise<MeetingSummary> {
  const {
    roomTitle,
    transcript,
    durationSeconds,
    participantNames,
    locale = 'en',
    redactPII = false,
    timeoutMs = 30_000,
  } = input

  const preparedTranscript = (redactPII ? redactTranscriptPII(transcript) : transcript).slice(
    0,
    8000,
  )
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
${preparedTranscript}

أعطِ ملخصاً تنفيذياً بفقرة واحدة، ثم القرارات الرئيسية كقائمة، ثم بنود العمل (المهمة والمسؤول إن وُجد).
أجِب بـ JSON بهذا الشكل:
{ "summary": "...", "keyDecisions": [...], "actionItems": [{ "task": "...", "owner": "..." }] }`
    : `Summarise the following meeting:
Title: ${roomTitle}
Duration: ${durationMin} minutes
Participants: ${participantNames.join(', ')}

Full transcript:
${preparedTranscript}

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
    signal: AbortSignal.timeout(timeoutMs),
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

  const json = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>
  }
  const content = json.choices?.[0]?.message?.content ?? '{}'

  let parsed: Partial<Omit<MeetingSummary, 'locale'>>
  try {
    parsed = JSON.parse(content) as Partial<Omit<MeetingSummary, 'locale'>>
  } catch {
    parsed = { summary: content }
  }

  return {
    summary: typeof parsed.summary === 'string' ? parsed.summary : '',
    keyDecisions: Array.isArray(parsed.keyDecisions) ? parsed.keyDecisions : [],
    actionItems: Array.isArray(parsed.actionItems) ? parsed.actionItems : [],
    locale,
  }
}
