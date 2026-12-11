import type { Block, Field } from 'payload'
import { editableImageField } from '@bunyaan/payload-frontend-editor'
import { processStepsLocales } from './config.locales'

export const ProcessSteps: Block = {
  slug: 'processSteps',
  imageURL: 'https://cloud.bunyaan.co.uk/process-and-how-it-work.png',
  labels: {
    singular: processStepsLocales.singularProcessSteps,
    plural: processStepsLocales.pluralProcessSteps,
  },
  interfaceName: 'ProcessStepsBlockProps',
  admin: {
    group: 'Content & Layout',
  },
  fields: [
    {
      name: 'alternateBgColor',
      type: 'checkbox',
      label: processStepsLocales.labelAlternateBgColor,
      defaultValue: false,
    },
    {
      name: 'badge',
      type: 'text',
      localized: true,
      label: processStepsLocales.labelBadge,
    },
    {
      name: 'title',
      type: 'text',
      localized: true,
      required: true,
      label: processStepsLocales.labelTitle,
    },
    {
      name: 'subtitle',
      type: 'textarea',
      localized: true,
      label: processStepsLocales.labelSubtitle,
    },
    {
      name: 'layout',
      type: 'select',
      label: processStepsLocales.labelLayout,
      options: [
        { label: 'Horizontal Timeline (Connected Steps)', value: 'horizontal' },
        { label: 'Step Cards (Grid with Elevation)', value: 'cards' },
        { label: 'Vertical Flow (Detailed Process)', value: 'vertical' },
      ],
      defaultValue: 'horizontal',
    },
    {
      name: 'steps',
      type: 'array',
      label: processStepsLocales.labelSteps,
      minRows: 1,
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'stepNumber',
              type: 'text',
              localized: true,
              label: processStepsLocales.labelStepNumber,
              defaultValue: '01',
              admin: {
                width: '30%',
              },
            },
            {
              name: 'title',
              type: 'text',
              localized: true,
              required: true,
              label: processStepsLocales.labelStepTitle,
              admin: {
                width: '70%',
              },
            },
          ],
        },
        {
          name: 'description',
          type: 'textarea',
          localized: true,
          label: processStepsLocales.labelStepDescription,
        },
        {
          type: 'row',
          fields: [
            {
              name: 'icon',
              type: 'select',
              label: processStepsLocales.labelStepIcon,
              options: [
                { label: 'Sparkles / AI', value: 'Sparkles' },
                { label: 'User / Signup', value: 'UserCheck' },
                { label: 'Settings / Config', value: 'Settings' },
                { label: 'Zap / Speed', value: 'Zap' },
                { label: 'Rocket / Launch', value: 'Rocket' },
                { label: 'Shield / Security', value: 'ShieldCheck' },
                { label: 'Check Circle / Complete', value: 'CheckCircle2' },
                { label: 'Layers / Modules', value: 'Layers' },
                { label: 'Globe / Deploy', value: 'Globe' },
              ],
              defaultValue: 'Sparkles',
              admin: {
                width: '50%',
              },
            },
          ],
        },
        editableImageField({
          overrides: {
            name: 'image',
            label: processStepsLocales.labelStepImage,
          },
        }) as Field,
      ],
    },
  ],
}
