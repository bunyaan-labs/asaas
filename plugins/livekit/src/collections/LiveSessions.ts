import type { CollectionConfig } from 'payload'

export const LiveSessions: CollectionConfig = {
  slug: 'live-sessions',
  labels: { singular: 'Session', plural: 'Sessions' },
  admin: {
    useAsTitle: 'participantIdentity',
    defaultColumns: ['room', 'user', 'participantIdentity', 'joinedAt', 'durationSeconds'],
    group: 'LiveKit',
    description: 'Participant session log — created automatically via webhooks.',
  },
  access: {
    read: ({ req: { user } }) => !!user,
    create: () => false,
    update: () => false,
    delete: ({ req: { user } }) => !!user,
  },
  timestamps: true,
  fields: [
    {
      name: 'room',
      type: 'relationship',
      relationTo: 'live-rooms',
      required: true,
      label: 'Room',
      index: true,
    },
    {
      name: 'user',
      type: 'relationship',
      relationTo: 'users',
      label: 'User',
      admin: {
        description: 'Linked Payload user (null for anonymous viewers).',
      },
    },
    {
      name: 'participantIdentity',
      type: 'text',
      required: true,
      label: 'Participant Identity',
      admin: { description: 'LiveKit participant identity string.' },
    },
    {
      name: 'participantName',
      type: 'text',
      label: 'Display Name',
    },
    {
      name: 'joinedAt',
      type: 'date',
      required: true,
      label: 'Joined At',
      admin: { readOnly: true },
    },
    {
      name: 'leftAt',
      type: 'date',
      label: 'Left At',
      admin: { readOnly: true },
    },
    {
      name: 'durationSeconds',
      type: 'number',
      label: 'Duration (seconds)',
      min: 0,
      admin: { readOnly: true },
    },
  ],
}

export function createLiveSessionsCollection(adminGroup = 'LiveKit'): CollectionConfig {
  return {
    ...LiveSessions,
    admin: { ...LiveSessions.admin, group: adminGroup },
  }
}
