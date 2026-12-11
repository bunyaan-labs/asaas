import type { GlobalConfig } from 'payload'

import { adminOrEditor } from '@/core'
import { onlyAdmin } from '@/core'
import { analyticsLocales } from './config.locales'

export const Analytics: GlobalConfig = {
  slug: 'analytics',
  label: analyticsLocales.labelAnalytics,
  admin: {
    group: analyticsLocales.groupGlobals,
    hidden: true,
  },
  access: {
    read: ({ req }) => {
      if (!req?.user) return false
      return adminOrEditor({ req })
    },
    update: ({ req }) => Boolean(onlyAdmin({ req })),
  },
  fields: [
    {
      name: 'enabled',
      label: analyticsLocales.labelEnabled,
      type: 'checkbox',
      defaultValue: true,
      admin: {
        description: analyticsLocales.descriptionIfDisabled_TheAna,
      },
    },
    {
      name: 'homePageViews',
      label: analyticsLocales.labelHomePageViews,
      type: 'group',
      fields: [
        {
          name: 'today',
          label: analyticsLocales.labelToday,
          type: 'group',
          fields: [
            {
              type: 'row',
              fields: [
                {
                  name: 'ymdUTC',
                  label: analyticsLocales.labelYmdUTC,
                  type: 'text',
                  admin: { readOnly: true },
                },
                {
                  name: 'views',
                  label: analyticsLocales.labelViews,
                  type: 'number',
                  defaultValue: 0,
                  admin: { readOnly: true },
                },
              ],
            },
            {
              name: 'countries',
              label: analyticsLocales.labelCountries,
              type: 'array',
              admin: {
                initCollapsed: true,
                readOnly: true,
              },
              fields: [
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'code',
                      label: analyticsLocales.labelCode,
                      type: 'text',
                      required: true,
                      admin: {
                        width: '50%',
                      },
                    },
                    {
                      name: 'views',
                      label: analyticsLocales.labelViews,
                      type: 'number',
                      required: true,
                      defaultValue: 0,
                      admin: {
                        width: '50%',
                      },
                    },
                  ],
                },
              ],
            },
          ],
        },
        {
          name: 'yesterday',
          label: analyticsLocales.labelYesterday,
          type: 'group',
          fields: [
            {
              type: 'row',
              fields: [
                {
                  name: 'ymdUTC',
                  label: analyticsLocales.labelYmdUTC,
                  type: 'text',
                  admin: { readOnly: true },
                },
                {
                  name: 'views',
                  label: analyticsLocales.labelViews,
                  type: 'number',
                  defaultValue: 0,
                  admin: { readOnly: true },
                },
              ],
            },

            {
              name: 'countries',
              label: analyticsLocales.labelCountries,
              type: 'array',
              admin: {
                initCollapsed: true,
                readOnly: true,
              },
              fields: [
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'code',
                      label: analyticsLocales.labelCode,
                      type: 'text',
                      required: true,
                      admin: {
                        width: '50%',
                      },
                    },
                    {
                      name: 'views',
                      label: analyticsLocales.labelViews,
                      type: 'number',
                      required: true,
                      defaultValue: 0,
                      admin: {
                        width: '50%',
                      },
                    },
                  ],
                },
              ],
            },
          ],
        },
        {
          name: 'last7Days',
          type: 'array',
          admin: {
            initCollapsed: true,
            readOnly: true,
          },
          labels: {
            singular: analyticsLocales.singularDay,
            plural: analyticsLocales.pluralLast_7Days,
          },
          fields: [
            {
              type: 'row',
              fields: [
                {
                  name: 'ymdUTC',
                  label: analyticsLocales.labelYmdUTC,
                  type: 'text',
                  required: true,
                  admin: {
                    width: '50%',
                  },
                },
                {
                  name: 'views',
                  label: analyticsLocales.labelViews,
                  type: 'number',
                  required: true,
                  defaultValue: 0,
                  admin: {
                    width: '50%',
                  },
                },
              ],
            },
            {
              name: 'countries',
              label: analyticsLocales.labelCountries,
              type: 'array',
              admin: {
                initCollapsed: true,
              },
              fields: [
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'code',
                      label: analyticsLocales.labelCode,
                      type: 'text',
                      required: true,
                      admin: {
                        width: '50%',
                      },
                    },
                    {
                      name: 'views',
                      label: analyticsLocales.labelViews,
                      type: 'number',
                      required: true,
                      defaultValue: 0,
                      admin: {
                        width: '50%',
                      },
                    },
                  ],
                },
              ],
            },
          ],
        },
        {
          name: 'last4Weeks',
          type: 'array',
          admin: {
            initCollapsed: true,
          },
          labels: {
            singular: analyticsLocales.singularWeek,
            plural: analyticsLocales.pluralLast_4Weeks,
          },
          fields: [
            {
              type: 'row',
              fields: [
                {
                  name: 'weekStartYmdUTC',
                  label: analyticsLocales.labelWeekStartYmdUTC,
                  type: 'text',
                  required: true,
                  admin: {
                    width: '50%',
                  },
                },
                {
                  name: 'views',
                  label: analyticsLocales.labelViews,
                  type: 'number',
                  required: true,
                  defaultValue: 0,
                  admin: {
                    width: '50%',
                  },
                },
              ],
            },
            {
              name: 'countries',
              label: analyticsLocales.labelCountries,
              type: 'array',
              admin: {
                initCollapsed: true,
              },
              fields: [
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'code',
                      label: analyticsLocales.labelCode,
                      type: 'text',
                      required: true,
                      admin: {
                        width: '50%',
                      },
                    },
                    {
                      name: 'views',
                      label: analyticsLocales.labelViews,
                      type: 'number',
                      required: true,
                      defaultValue: 0,
                      admin: {
                        width: '50%',
                      },
                    },
                  ],
                },
              ],
            },
          ],
        },
        {
          name: 'last12Months',
          type: 'array',
          admin: {
            initCollapsed: true,
          },
          labels: {
            singular: analyticsLocales.singularMonth,
            plural: analyticsLocales.pluralLast_12Months,
          },
          fields: [
            {
              type: 'row',
              fields: [
                {
                  name: 'monthUTC',
                  label: analyticsLocales.labelMonthUTC,
                  type: 'text',
                  required: true,
                  admin: {
                    width: '50%',
                  },
                },
                {
                  name: 'views',
                  label: analyticsLocales.labelViews,
                  type: 'number',
                  required: true,
                  defaultValue: 0,
                  admin: {
                    width: '50%',
                  },
                },
              ],
            },
            {
              name: 'countries',
              label: analyticsLocales.labelCountries,
              type: 'array',
              admin: {
                initCollapsed: true,
              },
              fields: [
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'code',
                      label: analyticsLocales.labelCode,
                      type: 'text',
                      required: true,
                      admin: {
                        width: '50%',
                      },
                    },
                    {
                      name: 'views',
                      label: analyticsLocales.labelViews,
                      type: 'number',
                      required: true,
                      defaultValue: 0,
                      admin: {
                        width: '50%',
                      },
                    },
                  ],
                },
              ],
            },
          ],
        },
        {
          name: 'last10Years',
          type: 'array',
          admin: {
            initCollapsed: true,
          },
          labels: {
            singular: analyticsLocales.singularYear,
            plural: analyticsLocales.pluralLast_10Years,
          },
          fields: [
            {
              type: 'row',
              fields: [
                {
                  name: 'yearUTC',
                  label: analyticsLocales.labelYearUTC,
                  type: 'number',
                  required: true,
                  admin: {
                    width: '50%',
                  },
                },
                {
                  name: 'views',
                  label: analyticsLocales.labelViews,
                  type: 'number',
                  required: true,
                  defaultValue: 0,
                  admin: {
                    width: '50%',
                  },
                },
              ],
            },
            {
              name: 'countries',
              label: analyticsLocales.labelCountries,
              type: 'array',
              admin: {
                initCollapsed: true,
              },
              fields: [
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'code',
                      label: analyticsLocales.labelCode,
                      type: 'text',
                      required: true,
                      admin: {
                        width: '50%',
                      },
                    },
                    {
                      name: 'views',
                      label: analyticsLocales.labelViews,
                      type: 'number',
                      required: true,
                      defaultValue: 0,
                      admin: {
                        width: '50%',
                      },
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  ],
}
