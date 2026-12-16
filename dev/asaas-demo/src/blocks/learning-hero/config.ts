import { commonBlockFields, defineBlock, editableImageField } from '@bunyaan/asaas/sdk/schema'
import { learningHeroLocales } from './config.locales'

export const LearningHeroBlock = defineBlock({
  slug: 'learningHero',
  labels: {
    singular: learningHeroLocales.singular,
    plural: learningHeroLocales.plural,
  },
  group: 'Content & Layout',
  includeAlternateBg: true,
  fields: [
    {
      name: 'headline',
      type: 'textarea',
      localized: true,
      defaultValue: 'Investing in\nKnowledge and',
      label: learningHeroLocales.headlineLabel,
      admin: {
        description: learningHeroLocales.headlineDescription,
      },
    },
    {
      name: 'headlineAccent',
      type: 'text',
      localized: true,
      defaultValue: 'Your Future',
      label: learningHeroLocales.headlineAccentLabel,
    },
    {
      name: 'subtitle',
      type: 'textarea',
      localized: true,
      defaultValue:
        'Our e-learning programs have been developed to be a vehicle of delivering multimedia learning solutions for your business.',
      label: learningHeroLocales.subtitleLabel,
    },
    commonBlockFields.ctaButton({
      overrides: {
        name: 'ctaButton',
        label: learningHeroLocales.ctaButtonLabel,
      },
    }),
    {
      type: 'row',
      fields: [
        {
          name: 'primaryStatValue',
          type: 'text',
          localized: true,
          defaultValue: '50+',
          label: learningHeroLocales.primaryStatValueLabel,
          admin: { width: '40%' },
        },
        {
          name: 'primaryStatLabel',
          type: 'text',
          localized: true,
          defaultValue: 'Career Courses',
          label: learningHeroLocales.primaryStatLabelLabel,
          admin: { width: '60%' },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'secondaryStatValue',
          type: 'text',
          localized: true,
          defaultValue: '1M+',
          label: learningHeroLocales.secondaryStatValueLabel,
          admin: { width: '40%' },
        },
        {
          name: 'secondaryStatLabel',
          type: 'text',
          localized: true,
          defaultValue: 'Our Students',
          label: learningHeroLocales.secondaryStatLabelLabel,
          admin: { width: '60%' },
        },
      ],
    },
    editableImageField({
      relationTo: 'page-media',
      asGroup: true,
      overrides: {
        name: 'heroImage',
        label: learningHeroLocales.heroImageLabel,
        localized: true,
        admin: {
          description: learningHeroLocales.heroImageDescription,
        },
      },
    }),
    {
      type: 'row',
      fields: [
        {
          name: 'floatingStatValue',
          type: 'text',
          localized: true,
          defaultValue: '175K',
          label: learningHeroLocales.floatingStatValueLabel,
          admin: { width: '40%' },
        },
        {
          name: 'floatingStatLabel',
          type: 'text',
          localized: true,
          defaultValue: 'Assisted Students',
          label: learningHeroLocales.floatingStatLabelLabel,
          admin: { width: '60%' },
        },
      ],
    },
    {
      name: 'showChartCard',
      type: 'checkbox',
      defaultValue: true,
      label: learningHeroLocales.showChartCardLabel,
    },
    {
      name: 'chartTitle',
      type: 'text',
      localized: true,
      defaultValue: 'Learning Chart',
      label: learningHeroLocales.chartTitleLabel,
      admin: {
        condition: (_, siblingData) => siblingData?.showChartCard !== false,
      },
    },
    {
      type: 'row',
      admin: {
        condition: (_, siblingData) => siblingData?.showChartCard !== false,
      },
      fields: [
        {
          name: 'chartScaleTop',
          type: 'text',
          localized: true,
          defaultValue: '20k',
          label: learningHeroLocales.chartScaleTopLabel,
          admin: { width: '33%' },
        },
        {
          name: 'chartScaleMid',
          type: 'text',
          localized: true,
          defaultValue: '10k',
          label: learningHeroLocales.chartScaleMidLabel,
          admin: { width: '33%' },
        },
        {
          name: 'chartScaleLow',
          type: 'text',
          localized: true,
          defaultValue: '1k',
          label: learningHeroLocales.chartScaleLowLabel,
          admin: { width: '34%' },
        },
      ],
    },
    {
      name: 'chartBars',
      type: 'array',
      maxRows: 8,
      label: learningHeroLocales.chartBarsLabel,
      admin: {
        condition: (_, siblingData) => siblingData?.showChartCard !== false,
      },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'label',
              type: 'text',
              localized: true,
              label: learningHeroLocales.chartBarLabelLabel,
              admin: { width: '60%' },
            },
            {
              name: 'percentage',
              type: 'text',
              defaultValue: '65',
              label: learningHeroLocales.chartBarPercentLabel,
              admin: { width: '40%' },
            },
          ],
        },
      ],
    },
  ],
})
