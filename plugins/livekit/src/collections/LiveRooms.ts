import type { CollectionConfig, Field } from 'payload'
import { defaultIsAdmin, defaultIsEditor } from '../config'
import {
  encryptLiveKitSecret,
  hashRoomPassword,
  isMaskedPasswordPlaceholder,
  isMaskedSecret,
  maskLiveKitSecret,
  stripPasswordMaskPlaceholder,
  tryDecryptLiveKitSecret,
} from '../security/secrets'
import { extractRelationId } from '../services/authz.service'
import type { LiveKitRoleCheck } from '../types'

export interface CreateLiveRoomsOptions {
  adminGroup?: string
  usersCollection?: string
  allowedRoleOptions?: Array<{ label: string; value: string }>
  isAdmin?: LiveKitRoleCheck
  isEditor?: LiveKitRoleCheck
  hasReservationsCollection?: boolean
  hasProductsCollection?: boolean
}

function safeMaskSecret(value: unknown): string {
  if (typeof value !== 'string' || !value) return ''
  try {
    return maskLiveKitSecret(tryDecryptLiveKitSecret(value))
  } catch {
    return '••••••••'
  }
}

function canReadRoomSecrets(
  req: { user?: any },
  doc: Record<string, unknown> | undefined,
  isAdmin: LiveKitRoleCheck,
): boolean {
  if (!req?.user) return false
  if (isAdmin(req.user)) return true
  const hostId = extractRelationId(doc?.host)
  return Boolean(hostId && hostId === String(req.user.id))
}

export function createLiveRoomsCollection(options: CreateLiveRoomsOptions = {}): CollectionConfig {
  const adminGroup = options.adminGroup ?? 'LiveKit'
  const usersCollection = options.usersCollection?.trim() || 'users'
  const allowedRoleOptions = options.allowedRoleOptions ?? [
    { label: 'Admin', value: 'admin' },
    { label: 'Editor', value: 'editor' },
    { label: 'Member', value: 'member' },
  ]
  const isAdmin = options.isAdmin ?? defaultIsAdmin
  const isEditor = options.isEditor ?? ((user) => isAdmin(user) || defaultIsEditor(user))
  const hasReservations = options.hasReservationsCollection !== false
  const hasProducts = options.hasProductsCollection !== false

  const secretFieldRead = ({ req, doc }: { req: { user?: any }; doc?: any }) =>
    canReadRoomSecrets(req, doc, isAdmin)

  const integrationFields: Field[] = []
  if (hasReservations) {
    integrationFields.push({
      name: 'reservation',
      type: 'relationship',
      relationTo: 'reservations' as any,
      label: 'Linked Reservation',
      admin: {
        description: 'Link to a booking/reservation record (virtual appointment).',
      },
    })
  }
  if (hasProducts) {
    integrationFields.push({
      name: 'featuredProducts',
      type: 'relationship',
      relationTo: 'products' as any,
      hasMany: true,
      label: 'Featured Products',
      admin: {
        description: 'Products available for live shopping overlays during the stream.',
      },
    })
  }
  integrationFields.push({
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
        access: { read: secretFieldRead },
        admin: { readOnly: true, description: 'Auto-provisioned when room goes live. Stored encrypted.' },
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
  })

  const ticketingFields: Field[] = [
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
  ]
  if (hasProducts) {
    ticketingFields.push({
      name: 'ticketProduct',
      type: 'relationship',
      relationTo: 'products' as any,
      label: 'Ticket Product',
      admin: {
        description:
          'Link to a Payload product representing the ticket. Used to verify purchase.',
      },
    })
  }
  ticketingFields.push(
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
  )

  return {
    slug: 'live-rooms',
    labels: { singular: 'Live Room', plural: 'Live Rooms' },
    admin: {
      useAsTitle: 'title',
      defaultColumns: ['title', 'roomType', 'status', 'scheduledStart', 'host'],
      group: adminGroup,
      description: 'Video conferences, live streams, 1:1 calls, and audio rooms.',
    },
    access: {
      read: () => true,
      create: ({ req: { user } }) => isAdmin(user) || isEditor(user),
      update: ({ req: { user } }) => {
        if (!user) return false
        if (isAdmin(user)) return true
        return { host: { equals: user.id } }
      },
      delete: ({ req: { user } }) => isAdmin(user),
    },
    hooks: {
      beforeChange: [
        ({ data, originalDoc, operation }) => {
          if (!data) return data
          const next: Record<string, any> = { ...data }

          // Auto-generate livekitRoomName on create if not already set
          if (operation === 'create' && next.slug && !next.livekitRoomName) {
            next.livekitRoomName = `lk_${next.slug}_${Date.now()}`
          }

          // Hash room password (preserving existing hash only when admin submits exact masked placeholder)
          if (typeof next.password === 'string') {
            const trimmed = next.password.trim()
            if (isMaskedPasswordPlaceholder(trimmed)) {
              if (
                typeof originalDoc?.password === 'string' &&
                originalDoc.password.length > 0 &&
                !isMaskedPasswordPlaceholder(originalDoc.password)
              ) {
                next.password = originalDoc.password
              } else {
                // Never overwrite DB hash with '••••••••' or undefined
                delete next.password
              }
            } else {
              const cleaned = stripPasswordMaskPlaceholder(trimmed).trim()
              next.password = cleaned.length > 0 ? hashRoomPassword(cleaned) : ''
            }
          }

          // Encrypt simulcast stream keys
          if (Array.isArray(next.simulcastDestinations)) {
            const origList = Array.isArray(originalDoc?.simulcastDestinations)
              ? originalDoc.simulcastDestinations
              : []
            next.simulcastDestinations = next.simulcastDestinations.map(
              (dest: Record<string, any>, idx: number) => {
                if (!dest || typeof dest.streamKey !== 'string') return dest
                if (isMaskedSecret(dest.streamKey)) {
                  const matched =
                    (dest.id && origList.find((o: any) => o?.id === dest.id)) || origList[idx]
                  return { ...dest, streamKey: matched?.streamKey ?? '' }
                }
                if (dest.streamKey.trim().length > 0) {
                  return { ...dest, streamKey: encryptLiveKitSecret(dest.streamKey) }
                }
                return dest
              },
            )
          }

          // Encrypt ingress stream key
          if (next.integration?.ingress && typeof next.integration.ingress.streamKey === 'string') {
            const incomingKey = next.integration.ingress.streamKey
            const nextKey = isMaskedSecret(incomingKey)
              ? originalDoc?.integration?.ingress?.streamKey ?? ''
              : incomingKey.trim().length > 0
                ? encryptLiveKitSecret(incomingKey)
                : incomingKey
            next.integration = {
              ...next.integration,
              ingress: {
                ...next.integration.ingress,
                streamKey: nextKey,
              },
            }
          }

          return next
        },
      ],
      afterRead: [
        ({ doc, req, context }) => {
          if (!doc || context?.internalLiveKitRead || req?.context?.internalLiveKitRead) return doc
          const canViewSecrets = canReadRoomSecrets(req, doc, isAdmin)

          if (!canViewSecrets) {
            delete doc.password
            if (Array.isArray(doc.simulcastDestinations)) {
              doc.simulcastDestinations = doc.simulcastDestinations.map(
                ({ streamKey: _streamKey, ...rest }: Record<string, unknown>) => rest,
              )
            }
            if (doc.integration?.ingress) {
              const { streamKey: _ingressKey, ...restIngress } = doc.integration.ingress
              doc.integration = { ...doc.integration, ingress: restIngress }
            }
            return doc
          }

          if (typeof doc.password === 'string' && doc.password.length > 0) {
            doc.password = '••••••••'
          }
          if (Array.isArray(doc.simulcastDestinations)) {
            doc.simulcastDestinations = doc.simulcastDestinations.map(
              (dest: Record<string, unknown>) => ({
                ...dest,
                ...(typeof dest.streamKey === 'string' && dest.streamKey.length > 0
                  ? { streamKey: safeMaskSecret(dest.streamKey) }
                  : {}),
              }),
            )
          }
          if (typeof doc.integration?.ingress?.streamKey === 'string' && doc.integration.ingress.streamKey.length > 0) {
            doc.integration = {
              ...doc.integration,
              ingress: {
                ...doc.integration.ingress,
                streamKey: safeMaskSecret(doc.integration.ingress.streamKey),
              },
            }
          }

          return doc
        },
      ],
    },
    timestamps: true,
    fields: [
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
          { label: 'Cancelled', value: 'cancelled' },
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
      {
        name: 'host',
        type: 'relationship',
        relationTo: usersCollection as any,
        required: true,
        label: 'Host',
        admin: { description: 'Primary host — receives roomAdmin + roomRecord grants.' },
      },
      {
        name: 'presenters',
        type: 'relationship',
        relationTo: usersCollection as any,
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
        options: allowedRoleOptions,
        admin: {
          condition: (data) => data?.access === 'roles_only',
          description: 'Only users with one of these roles can join.',
        },
      },
      {
        name: 'password',
        type: 'text',
        label: 'Room Password',
        access: { read: secretFieldRead },
        admin: {
          description:
            'Optional room passcode (stored hashed with scrypt). Clear and type a new value to change, or leave •••••••• unchanged to keep the current password.',
        },
      },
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
            name: 'enableWaitingRoom',
            type: 'checkbox',
            label: 'Enable Waiting Room / Lobby',
            defaultValue: false,
            admin: {
              description:
                'When enabled, non-host participants join with restricted SFU grants until admitted.',
            },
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
            access: { read: secretFieldRead },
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
      {
        name: 'integration',
        type: 'group',
        label: 'Ecosystem Integration',
        fields: integrationFields,
      },
      {
        name: 'ticketing',
        type: 'group',
        label: 'Ticketing',
        admin: {
          condition: (data) => data?.access === 'ticketed',
          description: 'Configure pay-per-view access for this event.',
        },
        fields: ticketingFields,
      },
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
}

export const LiveRooms: CollectionConfig = createLiveRoomsCollection()
