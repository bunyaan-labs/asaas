import type { CollectionConfig } from 'payload'

export const LiveRecordings: CollectionConfig = {
  slug: 'live-recordings',
  labels: { singular: 'Recording', plural: 'Recordings' },
  admin: {
    useAsTitle: 'egressId',
    defaultColumns: ['room', 'status', 'durationSeconds', 'recordedAt'],
    group: 'LiveKit',
    description: 'Cloud recordings created via LiveKit Egress.',
  },
  access: {
    read: ({ req: { user } }) => !!user,
    create: () => false, // Created only via webhook
    update: () => false, // Updated only via webhook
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

export function createLiveRecordingsCollection(adminGroup = 'LiveKit'): CollectionConfig {
  return {
    ...LiveRecordings,
    admin: { ...LiveRecordings.admin, group: adminGroup },
  }
}
