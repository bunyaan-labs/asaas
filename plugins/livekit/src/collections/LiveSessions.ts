import type { CollectionConfig } from 'payload'
import { defaultIsAdmin } from '../config'
import type { LiveKitRoleCheck } from '../types'

export interface CreateLiveSessionsOptions {
  adminGroup?: string
  usersCollection?: string
  isAdmin?: LiveKitRoleCheck
}

export function createLiveSessionsCollection(
  options: string | CreateLiveSessionsOptions = 'LiveKit',
): CollectionConfig {
  const opts: CreateLiveSessionsOptions =
    typeof options === 'string' ? { adminGroup: options } : options
  const adminGroup = opts.adminGroup ?? 'LiveKit'
  const usersCollection = opts.usersCollection?.trim() || 'users'
  const isAdmin = opts.isAdmin ?? defaultIsAdmin

  return {
    slug: 'live-sessions',
    labels: { singular: 'Session', plural: 'Sessions' },
    admin: {
      useAsTitle: 'participantIdentity',
      defaultColumns: ['room', 'user', 'participantIdentity', 'joinedAt', 'durationSeconds'],
      group: adminGroup,
      description: 'Participant session log — created automatically via webhooks.',
    },
    access: {
      read: ({ req: { user } }) => {
        if (!user) return false
        if (isAdmin(user)) return true
        return { user: { equals: user.id } }
      },
      create: () => false,
      update: () => false,
      delete: ({ req: { user } }) => isAdmin(user),
    },
    timestamps: true,
    fields: [
      {
        name: 'room',
        type: 'relationship',
        relationTo: 'live-rooms' as any,
        required: true,
        label: 'Room',
        index: true,
      },
      {
        name: 'user',
        type: 'relationship',
        relationTo: usersCollection as any,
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
}

export const LiveSessions: CollectionConfig = createLiveSessionsCollection()
