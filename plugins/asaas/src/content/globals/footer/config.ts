import type React from 'react'
import type { GlobalConfig, Field, Block } from 'payload'

import { link, adminOrEditor } from '@/core'
import { revalidateFooter } from './hooks/revalidateFooter'
import { createRevalidateGlobalHook } from '../header/hooks/revalidateHeader'
import { isGlobalConfig, mergeGlobalHooks } from '../header/config'
import { footerLocales } from './config.locales'

const footerMenuBlock: Block = {
  slug: 'menu',
  labels: {
    singular: footerLocales.blockMenuSingular,
    plural: footerLocales.blockMenuPlural,
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      localized: true,
      label: footerLocales.labelSectionTitle,
    },
    {
      name: 'items',
      label: footerLocales.labelMenuItems,
      type: 'array',
      maxRows: 8,
      fields: [
        link({
          appearances: false,
        }),
      ],
      admin: {
        initCollapsed: true,
        components: {
          RowLabel: '@bunyaan/asaas/admin/FooterRowLabel#RowLabel',
        },
      },
    },
  ],
}

const footerContactBlock: Block = {
  slug: 'contact',
  labels: {
    singular: footerLocales.blockContactSingular,
    plural: footerLocales.blockContactPlural,
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      localized: true,
      label: footerLocales.labelSectionTitle,
      admin: {
        description: footerLocales.descriptionContactSettings,
      },
    },
  ],
}

const footerSocialBlock: Block = {
  slug: 'social',
  labels: {
    singular: footerLocales.blockSocialSingular,
    plural: footerLocales.blockSocialPlural,
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      localized: true,
      label: footerLocales.labelSectionTitle,
      admin: {
        description: footerLocales.descriptionSocialSettings,
      },
    },
  ],
}

export const footerFields: Field[] = [
  {
    type: 'row',
    fields: [
      {
        name: 'hideFooter',
        label: footerLocales.labelHideFooter,
        type: 'checkbox',
        defaultValue: false,
        admin: {
          width: '50%',
          description: footerLocales.descriptionHideFooter,
        },
      },
      {
        name: 'showSiteName',
        label: footerLocales.labelShowSiteName,
        type: 'checkbox',
        defaultValue: true,
        admin: {
          width: '50%',
        },
      },
    ],
  },
  {
    type: 'row',
    fields: [
      {
        name: 'about',
        type: 'textarea',
        label: footerLocales.labelAbout,
        localized: true,
        admin: {
          width: '66.66%',
        },
      },
      {
        name: 'copyright',
        type: 'text',
        label: footerLocales.labelCopyright,
        localized: true,
        admin: {
          width: '33.33%',
        },
      },
    ],
  },
  {
    name: 'sections',
    label: footerLocales.labelSections,
    type: 'blocks',
    maxRows: 4,
    blocks: [footerMenuBlock, footerContactBlock, footerSocialBlock],
    admin: {
      initCollapsed: true,
      description: footerLocales.descriptionSections,
    },
  },
]

export interface FooterGlobalOptions {
  /**
   * Whether the Footer global is enabled. Set to false to disable/hide.
   * @default true
   */
  enabled?: boolean
  /**
   * Hide the Footer global from the Payload Admin UI navigation.
   * @default false
   */
  hidden?: boolean
  /**
   * Pass a full Payload `GlobalConfig` reference defined in your app (e.g. `src/globals/Footer/config.ts`)
   * to replace the default Footer schema cleanly without writing inline fields in `payload.config.ts`.
   */
  config?: GlobalConfig
  /**
   * Optional React component reference to register as the frontend Footer override.
   * For Next.js App Router, passing the UI component in `app/(frontend)/layout.tsx`
   * (`<AsaasLayout footerComponent={CustomFooter} />` or `footer={<CustomFooter />}`)
   * is recommended to keep React UI code out of `payload.config.ts` and Payload CLI scripts.
   */
  component?: React.ComponentType<any>
  /**
   * Automatically attach Next.js `revalidateTag('global_<slug>')` `afterChange` hook
   * when replacing the Footer global with a custom `GlobalConfig` so `getFooterData()` stays fresh.
   * @default true
   */
  revalidate?: boolean
  /**
   * Custom fields:
   * - Supply an array to completely replace the default footer fields.
   * - Supply a callback `(defaultFields: Field[]) => Field[]` to add, remove, or modify fields.
   */
  fields?: Field[] | ((defaultFields: Field[]) => Field[])
  /**
   * Convenience shorthand to append extra custom fields to the footer fields.
   */
  extraFields?: Field[]
  /**
   * Additional or overriding hooks for the Footer global.
   */
  hooks?: GlobalConfig['hooks']
  /**
   * Access control overrides for the Footer global.
   */
  access?: GlobalConfig['access']
  /**
   * Admin options override (group, description, etc.)
   */
  admin?: GlobalConfig['admin']
  /**
   * Full escape hatch to override any properties of the GlobalConfig.
   */
  overrides?: Partial<GlobalConfig>
}

/**
 * Accepted forms for `asaasPlugin({ footer })`:
 * - A custom Payload `GlobalConfig` reference (`footer: CustomFooterConfig`)
 * - An options object (`footer: { config, component, extraFields, fields, ... }`)
 * - `false` to hide/disable the built-in Footer global
 */
export type FooterGlobalOption = FooterGlobalOptions | GlobalConfig | false

/**
 * Factory function to build or wrap the Footer GlobalConfig.
 * Accepts a full custom `GlobalConfig` reference, a `FooterGlobalOptions` object, or `false`.
 */
export function buildFooterGlobal(input: FooterGlobalOption = {}): GlobalConfig {
  if (input === false) {
    return buildFooterGlobal({ enabled: false })
  }

  const customConfig: GlobalConfig | undefined = isGlobalConfig(input) ? input : input.config
  const options: FooterGlobalOptions = isGlobalConfig(input) ? {} : input

  const slug = customConfig?.slug || 'footer'
  const isHidden =
    options.hidden === true || options.enabled === false || customConfig?.admin?.hidden === true
  const shouldRevalidate = options.revalidate !== false

  let resolvedFields: Field[] = [...(customConfig ? customConfig.fields || [] : footerFields)]
  if (typeof options.fields === 'function') {
    resolvedFields = options.fields(resolvedFields)
  } else if (Array.isArray(options.fields)) {
    resolvedFields = options.fields
  }
  if (options.extraFields && options.extraFields.length > 0) {
    resolvedFields = [...resolvedFields, ...options.extraFields]
  }

  const revalidationHook = shouldRevalidate
    ? slug === 'footer'
      ? revalidateFooter
      : createRevalidateGlobalHook(slug)
    : undefined

  const baseConfig: GlobalConfig = {
    ...(customConfig || {}),
    slug,
    label: customConfig?.label ?? footerLocales.labelFooter,
    admin: {
      group: footerLocales.groupGlobals,
      ...(customConfig?.admin || {}),
      ...(options.admin || {}),
      ...(isHidden ? { hidden: true } : {}),
    },
    access: {
      read: () => true,
      update: ({ req }) => Boolean(adminOrEditor({ req })),
      ...(customConfig?.access || {}),
      ...(options.access || {}),
    },
    hooks: mergeGlobalHooks(customConfig?.hooks, options.hooks, revalidationHook),
    fields: resolvedFields,
  }

  if (options.overrides) {
    return {
      ...baseConfig,
      ...options.overrides,
      admin: {
        ...baseConfig.admin,
        ...options.overrides.admin,
        ...(isHidden ? { hidden: true } : {}),
      },
      access: {
        ...baseConfig.access,
        ...(options.overrides.access || {}),
      },
      hooks: mergeGlobalHooks(baseConfig.hooks, options.overrides.hooks),
    }
  }

  return baseConfig
}

export const Footer: GlobalConfig = buildFooterGlobal()
