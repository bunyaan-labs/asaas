import { z } from 'zod'
import { defineAITool } from '@bunyaan/payload-ai'
import type { AIToolDefinition } from '@bunyaan/payload-ai'

function textToLexical(text: string) {
  return {
    root: {
      type: 'root',
      version: 1,
      children: text
        .split('\n\n')
        .filter(Boolean)
        .map((para) => ({
          type: 'paragraph',
          version: 1,
          children: [
            {
              type: 'text',
              version: 1,
              text: para.trim(),
              format: 0,
              detail: 0,
              mode: 'normal' as const,
              style: '',
            },
          ],
          direction: null,
          format: '' as const,
          indent: 0,
        })),
    },
  }
}

const content_draftPost = defineAITool({
  name: 'content_draftPost',
  kind: 'propose',
  description:
    'Propose a new post with a title and body content. The body is plain text converted to Lexical rich-text format. Requires admin approval before publishing.',
  input: z.object({
    title: z.string(),
    body: z.string().describe('Plain text content for the post body'),
    status: z.enum(['draft', 'published']).default('draft'),
    rationale: z.string(),
  }),
  execute: async (input, ctx) => {
    return ctx.propose.create({
      collection: 'posts',
      items: [
        {
          patch: {
            title: input.title,
            content: textToLexical(input.body),
            _status: input.status,
          },
        },
      ],
      rationale: input.rationale,
    })
  },
})

const content_proposeSeo = defineAITool({
  name: 'content_proposeSeo',
  kind: 'propose',
  description:
    'Propose SEO metadata (title and description) for a post, page, or FAQ document. Requires admin approval before applying.',
  input: z.object({
    collection: z.enum(['posts', 'pages', 'faqs']),
    documentId: z.string(),
    metaTitle: z.string().max(70),
    metaDescription: z.string().max(160),
    rationale: z.string(),
  }),
  execute: async (input, ctx) => {
    return ctx.propose.update({
      collection: input.collection,
      items: [
        {
          id: input.documentId,
          patch: { meta: { title: input.metaTitle, description: input.metaDescription } },
        },
      ],
      rationale: input.rationale,
    })
  },
})

const content_translate = defineAITool({
  name: 'content_translate',
  kind: 'read',
  description:
    'Provides step-by-step instructions for translating a document to a target locale using other AI tools.',
  input: z.object({
    collection: z.string(),
    documentId: z.string(),
    targetLocale: z.enum(['en', 'ar']),
    fields: z.array(z.string()).optional(),
  }),
  execute: async (input) => {
    const fieldList = (input.fields ?? []).join(', ') || 'all text fields'
    return {
      instruction:
        `To translate document ${input.documentId} in collection '${input.collection}' to locale '${input.targetLocale}': ` +
        `(1) use core_getDocument to read the current content, ` +
        `(2) translate the specified fields (${fieldList}), ` +
        `(3) call core_proposeUpdate with the translated values and a rationale explaining the translation.`,
    }
  },
})

export const contentAITools: AIToolDefinition[] = [
  content_draftPost,
  content_proposeSeo,
  content_translate,
]
