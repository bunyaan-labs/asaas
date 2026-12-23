import type { CollectionConfig } from 'payload'

export const LiveRooms: CollectionConfig = {
  slug: 'live-rooms',
  labels: { singular: 'Live Room', plural: 'Live Rooms' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'roomType', 'status', 'scheduledStart', 'host'],
    group: 'LiveKit',
    description: 'Video conferences, live streams, 1:1 calls, and audio rooms.',
  },
  access: {
    read: () => true,
    create: ({ req: { user } }) => !!user,
    update: ({ req: { user } }) => !!user,
    delete: ({ req: { user } }) => !!user,
  },
  hooks: {
    beforeChange: [
      ({ data, operation }) => {
        // Auto-generate livekitRoomName on create
        if (operation === 'create' && data?.slug) {
          return { ...data, livekitRoomName: `lk_${data.slug}_${Date.now()}` }
        }
        return data
      },
    ],
  },
  timestamps: true,
  fields: [
    // ── Core identity ────────────────────────────────────────────────────────
    {
      name: 'title',
      type: 'text',
      required: true,
      localized: true,
      label: { en: 'Title', ar: 'العنوان' },
      admin: { description: { en: 'Display name for the room', ar: 'الاسم المعروض للغرفة' } },
    },
    {
      name: 'slug',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      label: 'Slug',
      admin: {
        description: 'URL handle — auto-generated from title if left empty',
      },
      hooks: {
        beforeValidate: [
          ({ value, data }) => {
            if (!value && data?.title) {
              const title = typeof data.title === 'object' ? (data.title.en ?? '') : data.title
              return String(title)
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, '-')
                .replace(/^-|-$/g, '')
            }
            return value
          },
        ],
      },
    },
    {
      name: 'roomType',
      type: 'select',
      required: true,
      defaultValue: 'conference',
      label: 'Room Type',
      options: [
        { label: 'Video Conference', value: 'conference' },
        { label: 'Live Stream', value: 'stream' },
        { label: '1:1 Call', value: 'call' },
        { label: 'Audio Room', value: 'audio_room' },
      ],
      admin: {
        description: 'Determines the UI mode and permission defaults.',
      },
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'scheduled',
      label: 'Status',
      options: [
        { label: 'Scheduled', value: 'scheduled' },
        { label: 'Live', value: 'live' },
        { label: 'Ended', value: 'ended' },
      ],
      admin: {
        description: 'Updated automatically via LiveKit webhooks.',
      },
    },
    {
      name: 'scheduledStart',
      type: 'date',
      label: 'Scheduled Start',
      admin: {
        date: { pickerAppearance: 'dayAndTime' },
        condition: (data) => data?.status === 'scheduled',
      },
    },
    {
      name: 'scheduledEnd',
      type: 'date',
      label: 'Scheduled End',
      admin: {
        date: { pickerAppearance: 'dayAndTime' },
        condition: (data) => data?.status === 'scheduled',
      },
    },

    // ── Participants & moderation ─────────────────────────────────────────────
    {
      name: 'host',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      label: 'Host',
      admin: { description: 'Primary host — receives roomAdmin + roomRecord grants.' },
    },
    {
      name: 'presenters',
      type: 'relationship',
      relationTo: 'users',
      hasMany: true,
      label: 'Presenters',
      admin: { description: 'Co-hosts who can publish video/audio.' },
    },
    {
      name: 'access',
      type: 'select',
      required: true,
      defaultValue: 'public',
      label: 'Access Control',
      options: [
        { label: 'Public — anyone can join', value: 'public' },
        { label: 'Members Only', value: 'members_only' },
        { label: 'Specific Roles Only', value: 'roles_only' },
        { label: 'Ticketed (paid)', value: 'ticketed' },
      ],
    },
    {
      name: 'allowedRoles',
      type: 'select',
      hasMany: true,
      label: 'Allowed Roles',
      options: [
        { label: 'Admin', value: 'admin' },
        { label: 'Editor', value: 'editor' },
        { label: 'Member', value: 'member' },
      ],
      admin: {
        condition: (data) => data?.access === 'roles_only',
        description: 'Only users with one of these roles can join.',
      },
    },
    {
      name: 'password',
      type: 'text',
      label: 'Room Password',
      admin: {
        description: 'Optional PIN for extra protection.',
      },
    },

    // ── Room settings ─────────────────────────────────────────────────────────
    {
      name: 'settings',
      type: 'group',
      label: 'Room Settings',
      fields: [
        {
          name: 'maxParticipants',
          type: 'number',
          label: 'Max Participants',
          defaultValue: 50,
          min: 1,
          max: 500,
        },
        {
          name: 'isRecordingEnabled',
          type: 'checkbox',
          label: 'Enable Cloud Recording',
          defaultValue: false,
        },
        {
          name: 'enableChat',
          type: 'checkbox',
          label: 'Enable Chat',
          defaultValue: true,
        },
        {
          name: 'enableScreenShare',
          type: 'checkbox',
          label: 'Enable Screen Share',
          defaultValue: true,
        },
        {
          name: 'muteOnEntry',
          type: 'checkbox',
          label: 'Mute Participants on Entry',
          defaultValue: false,
        },
        {
          name: 'autoEndIdleMinutes',
          type: 'number',
          label: 'Auto-End After N Idle Minutes',
          defaultValue: 15,
          min: 1,
          admin: { description: 'Room auto-closes when empty for this many minutes.' },
        },
      ],
    },

    // ── Simulcast / social restreaming ────────────────────────────────────────
    {
      name: 'simulcastDestinations',
      type: 'array',
      label: 'Simulcast Destinations',
      admin: {
        description: 'Stream simultaneously to YouTube, Twitch, Facebook, etc.',
        condition: (data) => data?.roomType === 'stream',
      },
      fields: [
        {
          name: 'platform',
          type: 'select',
          required: true,
          label: 'Platform',
          options: [
            { label: 'YouTube Live', value: 'youtube' },
            { label: 'Twitch', value: 'twitch' },
            { label: 'Facebook Live', value: 'facebook' },
            { label: 'LinkedIn Live', value: 'linkedin' },
            { label: 'Kick', value: 'kick' },
            { label: 'Custom RTMP', value: 'custom' },
          ],
        },
        {
          name: 'label',
          type: 'text',
          label: 'Label',
          admin: { description: 'e.g. "Official YouTube Channel"' },
        },
        {
          name: 'rtmpUrl',
          type: 'text',
          required: true,
          label: 'RTMP URL',
          admin: { description: 'e.g. rtmp://a.rtmp.youtube.com/live2' },
          hooks: {
            beforeValidate: [
              ({ value, siblingData }) => {
                if (!value && siblingData?.platform) {
                  const defaults: Record<string, string> = {
                    youtube: 'rtmp://a.rtmp.youtube.com/live2',
                    twitch: 'rtmp://live.twitch.tv/app',
                    facebook: 'rtmps://live-api-s.facebook.com:443/rtmp/',
                    linkedin: 'rtmp://live-api.linkedin.com:443/rtmp/',
                    kick: 'rtmp://fa723fc1b171.global-contribute.live-video.net/app/',
                  }
                  return defaults[siblingData.platform as string] ?? ''
                }
                return value
              },
            ],
          },
        },
        {
          name: 'streamKey',
          type: 'text',
          required: true,
          label: 'Stream Key',
          admin: { description: 'Your private stream key — stored encrypted.' },
        },
        {
          name: 'enabled',
          type: 'checkbox',
          label: 'Enabled',
          defaultValue: true,
        },
      ],
    },

    // ── Ecosystem integration ─────────────────────────────────────────────────
    {
      name: 'integration',
      type: 'group',
      label: 'Ecosystem Integration',
      fields: [
        {
          name: 'reservation',
          type: 'relationship',
          relationTo: 'reservations',
          label: 'Linked Reservation',
          admin: {
            description: 'Link to an Asaas Reservations booking (virtual appointment).',
            condition: () => {
              // Only show if reservations collection exists
              return true
            },
          },
        },
        {
          name: 'featuredProducts',
          type: 'relationship',
          relationTo: 'products',
          hasMany: true,
          label: 'Featured Products',
          admin: {
            description: 'Products available for live shopping overlays during the stream.',
          },
        },
        {
          name: 'ingress',
          type: 'group',
          label: 'OBS / RTMP Ingress',
          admin: {
            description: 'Credentials for broadcasting via OBS or RTMP encoder.',
            condition: (data) => data?.roomType === 'stream',
          },
          fields: [
            {
              name: 'serverUrl',
              type: 'text',
              label: 'Ingress Server URL',
              admin: { readOnly: true, description: 'Auto-provisioned when room goes live.' },
            },
            {
              name: 'streamKey',
              type: 'text',
              label: 'Stream Key',
              admin: { readOnly: true, description: 'Auto-provisioned when room goes live.' },
            },
            {
              name: 'streamType',
              type: 'select',
              label: 'Stream Type',
              defaultValue: 'rtmp',
              options: [
                { label: 'RTMP (OBS, Streamlabs)', value: 'rtmp' },
                { label: 'WHIP (Browser WebRTC)', value: 'whip' },
              ],
            },
          ],
        },
      ],
    },

    // ── Ticketing / pay-per-view ──────────────────────────────────────────────
    {
      name: 'ticketing',
      type: 'group',
      label: 'Ticketing',
      admin: {
        condition: (data) => data?.access === 'ticketed',
        description: 'Configure pay-per-view access for this event.',
      },
      fields: [
        {
          name: 'price',
          type: 'number',
          label: 'Ticket Price',
          min: 0,
          admin: { description: 'Set to 0 for a free ticketed event (requires sign-up).' },
        },
        {
          name: 'currency',
          type: 'text',
          label: 'Currency',
          defaultValue: 'USD',
        },
        {
          name: 'ticketProduct',
          type: 'relationship',
          relationTo: 'products',
          label: 'Ticket Product',
          admin: {
            description:
              'Link to a Payload product representing the ticket. Used to verify purchase.',
          },
        },
        {
          name: 'maxTickets',
          type: 'number',
          label: 'Max Tickets',
          min: 1,
          admin: { description: 'Leave empty for unlimited.' },
        },
        {
          name: 'previewDurationSeconds',
          type: 'number',
          label: 'Free Preview (seconds)',
          defaultValue: 180,
          min: 0,
          admin: {
            description:
              'Non-paying viewers can watch this many seconds before the paywall appears.',
          },
        },
        {
          name: 'enableTipping',
          type: 'checkbox',
          label: 'Enable In-Stream Tipping / Super Chats',
          defaultValue: false,
        },
      ],
    },

    // ── Internal LiveKit identifier (read-only) ───────────────────────────────
    {
      name: 'livekitRoomName',
      type: 'text',
      label: 'LiveKit Room Name',
      admin: {
        readOnly: true,
        description: 'Internal LiveKit SFU room identifier — auto-generated.',
        position: 'sidebar',
      },
    },
  ],
}

export interface CreateLiveRoomsOptions {
  adminGroup?: string
}

export function createLiveRoomsCollection(options: CreateLiveRoomsOptions = {}): CollectionConfig {
  return {
    ...LiveRooms,
    admin: { ...LiveRooms.admin, group: options.adminGroup ?? 'LiveKit' },
  }
}
