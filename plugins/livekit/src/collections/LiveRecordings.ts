import type { CollectionConfig } from 'payload'
import { defaultIsAdmin, defaultIsEditor } from '../config'
import type { LiveKitRoleCheck } from '../types'

export interface CreateLiveRecordingsOptions {
  adminGroup?: string
  isAdmin?: LiveKitRoleCheck
  isEditor?: LiveKitRoleCheck
}

export function createLiveRecordingsCollection(
  options: string | CreateLiveRecordingsOptions = 'LiveKit',
): CollectionConfig {
  const opts: CreateLiveRecordingsOptions =
    typeof options === 'string' ? { adminGroup: options } : options
  const adminGroup = opts.adminGroup ?? 'LiveKit'
  const isAdmin = opts.isAdmin ?? defaultIsAdmin
  const isEditor = opts.isEditor ?? ((user) => isAdmin(user) || defaultIsEditor(user))

  return {
    slug: 'live-recordings',
    labels: { singular: 'Recording', plural: 'Recordings' },
    admin: {
      useAsTitle: 'egressId',
      defaultColumns: ['room', 'status', 'durationSeconds', 'recordedAt'],
      group: adminGroup,
      description: 'Cloud recordings created via LiveKit Egress.',
    },
    access: {
      read: ({ req: { user } }) => isAdmin(user) || isEditor(user),
      create: () => false, // Created only via server/webhook
      update: () => false, // Updated only via server/webhook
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
        name: 'egressId',
        type: 'text',
        required: true,
        unique: true,
        label: 'Egress ID',
        admin: {
          description: 'LiveKit Egress job identifier.',
          readOnly: true,
        },
      },
      {
        name: 'status',
        type: 'select',
        required: true,
        defaultValue: 'starting',
        label: 'Status',
        options: [
          { label: 'Starting', value: 'starting' },
          { label: 'Active', value: 'active' },
          { label: 'Completed', value: 'completed' },
          { label: 'Failed', value: 'failed' },
        ],
      },
      {
        name: 'fileUrl',
        type: 'text',
        label: 'File URL',
        admin: {
          description: 'Direct S3/R2 URL to the MP4 recording.',
          readOnly: true,
        },
      },
      {
        name: 'thumbnailUrl',
        type: 'text',
        label: 'Thumbnail URL',
        admin: { readOnly: true },
      },
      {
        name: 'durationSeconds',
        type: 'number',
        label: 'Duration (seconds)',
        min: 0,
        admin: { readOnly: true },
      },
      {
        name: 'sizeBytes',
        type: 'number',
        label: 'File Size (bytes)',
        min: 0,
        admin: { readOnly: true },
      },
      {
        name: 'recordedAt',
        type: 'date',
        label: 'Recorded At',
        admin: { readOnly: true },
      },
    ],
  }
}

export const LiveRecordings: CollectionConfig = createLiveRecordingsCollection()
