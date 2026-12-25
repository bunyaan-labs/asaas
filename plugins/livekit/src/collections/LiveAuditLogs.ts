import type { CollectionConfig } from 'payload'
import { defaultIsAdmin } from '../config'
import type { LiveKitRoleCheck } from '../types'

export interface CreateLiveAuditLogsOptions {
  adminGroup?: string
  usersCollection?: string
  isAdmin?: LiveKitRoleCheck
}

/**
 * HIPAA / GDPR compliance audit log collection.
 *
 * Records immutable consent and session events for telemedicine,
 * legal, and enterprise use cases.
 *
 * Records are write-once — created only via webhook/server action,
 * never editable after creation, readable by admins only.
 */
export function createLiveAuditLogsCollection(
  options: string | CreateLiveAuditLogsOptions = 'LiveKit',
): CollectionConfig {
  const opts: CreateLiveAuditLogsOptions =
    typeof options === 'string' ? { adminGroup: options } : options
  const adminGroup = opts.adminGroup ?? 'LiveKit'
  const usersCollection = opts.usersCollection?.trim() || 'users'
  const isAdmin = opts.isAdmin ?? defaultIsAdmin

  return {
    slug: 'live-audit-logs',
    labels: { singular: 'Audit Log', plural: 'Audit Logs' },
    admin: {
      useAsTitle: 'eventType',
      defaultColumns: ['eventType', 'room', 'user', 'ipAddress', 'createdAt'],
      group: adminGroup,
      description: 'Immutable compliance audit trail for HIPAA / GDPR telehealth sessions.',
    },
    access: {
      read: ({ req: { user } }) => isAdmin(user),
      create: () => false, // Only created via server
      update: () => false, // Immutable
      delete: () => false, // Cannot delete audit logs
    },
    timestamps: true,
    fields: [
      {
        name: 'eventType',
        type: 'select',
        required: true,
        label: 'Event Type',
        options: [
          { label: 'Session Started', value: 'session_started' },
          { label: 'Patient Joined', value: 'patient_joined' },
          { label: 'Practitioner Joined', value: 'practitioner_joined' },
          { label: 'Consent Captured', value: 'consent_captured' },
          { label: 'Session Ended', value: 'session_ended' },
          { label: 'Recording Started', value: 'recording_started' },
          { label: 'Recording Stopped', value: 'recording_stopped' },
          { label: 'Participant Removed', value: 'participant_removed' },
          { label: 'E2EE Enabled', value: 'e2ee_enabled' },
          { label: 'Access Denied', value: 'access_denied' },
        ],
        index: true,
      },
      {
        name: 'room',
        type: 'relationship',
        relationTo: 'live-rooms' as any,
        label: 'Room',
        index: true,
      },
      {
        name: 'user',
        type: 'relationship',
        relationTo: usersCollection as any,
        label: 'User',
        admin: { description: 'Authenticated user who triggered the event (null for anonymous).' },
      },
      {
        name: 'participantIdentity',
        type: 'text',
        label: 'Participant Identity',
        admin: { description: 'LiveKit participant identity string.' },
      },
      {
        name: 'ipAddress',
        type: 'text',
        label: 'IP Address',
        admin: { readOnly: true },
      },
      {
        name: 'userAgent',
        type: 'text',
        label: 'User Agent',
        admin: { readOnly: true },
      },
      {
        name: 'consentText',
        type: 'textarea',
        label: 'Consent Text',
        admin: {
          description:
            'Verbatim consent statement accepted by the user (for consent_captured events).',
          condition: (data) => data?.eventType === 'consent_captured',
        },
      },
      {
        name: 'metadata',
        type: 'json',
        label: 'Event Metadata',
        admin: { description: 'Additional event-specific data (connection quality, device info, etc.).' },
      },
    ],
  }
}

export const LiveAuditLogs: CollectionConfig = createLiveAuditLogsCollection()
