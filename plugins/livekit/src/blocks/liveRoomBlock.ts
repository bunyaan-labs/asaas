import type { Block } from 'payload'

export const liveRoomBlock: Block = {
  slug: 'liveRoomBlock',
  labels: { singular: 'Live Room', plural: 'Live Rooms' },
  fields: [
    {
      name: 'room',
      type: 'relationship',
      relationTo: 'live-rooms' as any,
      required: true,
      label: 'Room',
      admin: { description: 'Select the live room to embed on this page.' },
    },
    {
      name: 'displayMode',
      type: 'select',
      label: 'Display Mode',
      defaultValue: 'inline',
      options: [
        { label: 'Inline Player', value: 'inline' },
        { label: 'Full Viewport Hero', value: 'fullscreen' },
      ],
    },
    {
      name: 'height',
      type: 'number',
      label: 'Height (px)',
      defaultValue: 600,
      admin: { condition: (data) => data?.displayMode === 'inline' },
    },
    {
      name: 'enableChat',
      type: 'checkbox',
      label: 'Enable Chat',
      defaultValue: true,
    },
    {
      name: 'enableReactions',
      type: 'checkbox',
      label: 'Enable Reactions',
      defaultValue: true,
    },
  ],
}
