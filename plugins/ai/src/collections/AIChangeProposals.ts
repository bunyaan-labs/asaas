import type { CollectionConfig, CollectionSlug } from 'payload'
import type { ResolvedAIOptions } from '../plugin/options'
import { PROPOSAL_STATES } from '../trust/types'

export function AIChangeProposals(options: ResolvedAIOptions): CollectionConfig {
  const isAdmin = options.isAdmin
  return {
    slug: 'ai-change-proposals',
    admin: {
      group: options.admin.group,
      useAsTitle: 'title',
      defaultColumns: ['shortId', 'title', 'operation', 'targetCollection', 'state', 'updatedAt'],
      components: {
        beforeListTable: [
          '@bunyaan/payload-ai/admin/components/ProposalReviewBanner#ProposalReviewBanner',
        ],
      },
    },
    access: {
      create: () => false,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- access args may carry doc at runtime
      read: (rawArgs: any) => {
        const req = rawArgs.req
        const doc = rawArgs.doc
        if (!req.user) return false
        const userId = String(req.user.id)
        const requestedBy =
          typeof doc?.requestedBy === 'object'
            ? String((doc.requestedBy as { id?: unknown })?.id ?? doc.requestedBy)
            : String(doc?.requestedBy ?? '')
        return userId === requestedBy || isAdmin(req.user)
      },
      update: () => false,
      delete: () => false,
    },
    fields: [
      {
        name: 'shortId',
        type: 'text',
        unique: true,
        index: true,
      },
      {
        name: 'title',
        type: 'text',
        required: true,
      },
      {
        name: 'state',
        type: 'select',
        required: true,
        index: true,
        options: PROPOSAL_STATES.map((s) => ({ label: s, value: s })),
      },
      {
        name: 'operation',
        type: 'select',
        required: true,
        options: [
          { label: 'Create', value: 'create' },
          { label: 'Update', value: 'update' },
          { label: 'Delete', value: 'delete' },
          { label: 'Publish', value: 'publish' },
          { label: 'Unpublish', value: 'unpublish' },
        ],
      },
      {
        name: 'provider',
        type: 'text',
        admin: { readOnly: true },
      },
      {
        name: 'model',
        type: 'text',
        admin: { readOnly: true },
      },
      {
        name: 'targetCollection',
        type: 'text',
        required: true,
        index: true,
      },
      {
        name: 'items',
        type: 'array',
        fields: [
          { name: 'documentId', type: 'text' },
          { name: 'documentTitle', type: 'text' },
          { name: 'patch', type: 'json' },
          { name: 'changes', type: 'json' },
          { name: 'expectedBefore', type: 'json' },
          { name: 'baseVersionUpdatedAt', type: 'date' },
          { name: 'selected', type: 'checkbox', defaultValue: true },
          { name: 'result', type: 'json' },
        ],
      },
      {
        name: 'goal',
        type: 'textarea',
        admin: {
          description: 'Intended goal or expected outcome of this proposed change',
        },
      },
      {
        name: 'rationale',
        type: 'textarea',
      },
      {
        name: 'requestedBy',
        type: 'relationship',
        relationTo: options.usersCollection as CollectionSlug,
        required: true,
        index: true,
      },
      {
        name: 'conversation',
        type: 'relationship',
        relationTo: 'ai-conversations' as CollectionSlug,
      },
      {
        name: 'originChannel',
        type: 'select',
        options: ['admin', 'whatsapp', 'telegram', 'mcp'].map((v) => ({ label: v, value: v })),
      },
      {
        name: 'approvedBy',
        type: 'relationship',
        relationTo: options.usersCollection as CollectionSlug,
      },
      {
        name: 'approvedAt',
        type: 'date',
      },
      {
        name: 'approvalChannel',
        type: 'select',
        options: ['admin', 'whatsapp', 'telegram'].map((v) => ({ label: v, value: v })),
      },
      {
        name: 'appliedAt',
        type: 'date',
      },
      {
        name: 'risk',
        type: 'group',
        fields: [
          {
            name: 'level',
            type: 'select',
            options: [
              { label: 'Low', value: 'low' },
              { label: 'Medium', value: 'medium' },
              { label: 'High', value: 'high' },
              { label: 'Critical', value: 'critical' },
            ],
          },
          {
            name: 'reasons',
            type: 'json',
          },
        ],
      },
      {
        name: 'allowedModes',
        type: 'select',
        hasMany: true,
        options: [
          { label: 'Live', value: 'live' },
          { label: 'Draft', value: 'draft' },
          { label: 'Staged', value: 'staged' },
        ],
      },
      {
        name: 'executionMode',
        type: 'select',
        options: [
          { label: 'Live', value: 'live' },
          { label: 'Draft', value: 'draft' },
          { label: 'Staged', value: 'staged' },
        ],
      },
      {
        name: 'scheduledFor',
        type: 'date',
      },
      {
        name: 'jobId',
        type: 'text',
        admin: { description: 'Job ID for the scheduled apply task' },
      },
      {
        name: 'reminderJobId',
        type: 'text',
        admin: { description: 'Job ID for the reminder task' },
      },
      {
        name: 'confirmationCodeHash',
        type: 'text',
        admin: { hidden: true },
      },
      {
        name: 'expiresAt',
        type: 'date',
        index: true,
      },
      {
        name: 'revertOf',
        type: 'relationship',
        relationTo: 'ai-change-proposals' as CollectionSlug,
      },
      {
        name: 'error',
        type: 'textarea',
      },
      {
        name: 'timeline',
        type: 'array',
        fields: [
          { name: 'event', type: 'text' },
          { name: 'at', type: 'date' },
          { name: 'actor', type: 'text' },
          { name: 'detail', type: 'json' },
        ],
      },
    ],
  }
}
