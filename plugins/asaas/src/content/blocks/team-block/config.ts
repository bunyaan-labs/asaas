import type { Block, Field } from 'payload'
import { editableImageField } from '@bunyaan/payload-frontend-editor'
import { teamBlockLocales } from './config.locales'

export const TeamBlock: Block = {
  slug: 'teamBlock',
  imageURL: 'https://cloud.bunyaan.co.uk/team-and-leadership.png',
  labels: {
    singular: teamBlockLocales.singularTeamBlock,
    plural: teamBlockLocales.pluralTeamBlocks,
  },
  interfaceName: 'TeamBlockProps',
  admin: {
    group: 'Content & Layout',
  },
  fields: [
    {
      name: 'alternateBgColor',
      type: 'checkbox',
      label: teamBlockLocales.labelAlternateBgColor,
      defaultValue: false,
    },
    {
      name: 'badge',
      type: 'text',
      localized: true,
      label: teamBlockLocales.labelBadge,
    },
    {
      name: 'title',
      type: 'text',
      localized: true,
      required: true,
      label: teamBlockLocales.labelTitle,
    },
    {
      name: 'subtitle',
      type: 'textarea',
      localized: true,
      label: teamBlockLocales.labelSubtitle,
    },
    {
      name: 'columns',
      type: 'select',
      label: teamBlockLocales.labelColumns,
      options: [
        { label: '2 Columns', value: '2' },
        { label: '3 Columns', value: '3' },
        { label: '4 Columns', value: '4' },
      ],
      defaultValue: '3',
    },
    {
      name: 'members',
      type: 'array',
      label: teamBlockLocales.labelMembers,
      minRows: 1,
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'name',
              type: 'text',
              localized: true,
              required: true,
              label: teamBlockLocales.labelMemberName,
              admin: {
                width: '50%',
              },
            },
            {
              name: 'role',
              type: 'text',
              localized: true,
              required: true,
              label: teamBlockLocales.labelMemberRole,
              admin: {
                width: '50%',
              },
            },
          ],
        },
        {
          name: 'bio',
          type: 'textarea',
          localized: true,
          label: teamBlockLocales.labelMemberBio,
        },
        editableImageField({
          overrides: {
            name: 'photo',
            label: teamBlockLocales.labelMemberPhoto,
          },
        }) as Field,
        {
          type: 'row',
          fields: [
            {
              name: 'linkedin',
              type: 'text',
              label: teamBlockLocales.labelLinkedin,
              admin: {
                width: '25%',
              },
            },
            {
              name: 'twitter',
              type: 'text',
              label: teamBlockLocales.labelTwitter,
              admin: {
                width: '25%',
              },
            },
            {
              name: 'github',
              type: 'text',
              label: teamBlockLocales.labelGithub,
              admin: {
                width: '25%',
              },
            },
            {
              name: 'email',
              type: 'text',
              label: teamBlockLocales.labelEmail,
              admin: {
                width: '25%',
              },
            },
          ],
        },
      ],
    },
  ],
}
