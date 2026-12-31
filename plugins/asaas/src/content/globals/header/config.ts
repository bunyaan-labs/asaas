import type React from 'react'
import type { GlobalConfig, Field } from 'payload'

import { link } from '@/core'
import { createRevalidateGlobalHook, revalidateHeader } from './hooks/revalidateHeader'
import { buttonField } from '@/core'
import { headerLocales } from './config.locales'
import { adminOrEditor } from '@/core'

/**
 * Type guard that distinguishes a full Payload `GlobalConfig` reference
 * (e.g. `export const CustomHeader: GlobalConfig = { slug: 'header', fields: [...] }`)
 * from an Asaas `HeaderGlobalOptions` / `FooterGlobalOptions` object.
 */
export function isGlobalConfig(value: unknown): value is GlobalConfig {
  return (
    typeof value === 'object' &&
    value !== null &&
    'slug' in value &&
    typeof (value as GlobalConfig).slug === 'string' &&
    'fields' in value &&
    Array.isArray((value as GlobalConfig).fields)
  )
}

export const headerFields: Field[] = [
  {
    name: 'hideHeader',
    label: headerLocales.labelHideHeader,
    type: 'checkbox',
    defaultValue: false,
    admin: {
      description: headerLocales.descriptionHideHeader,
    },
  },
  {
    type: 'row',
    fields: [
      {
        name: 'variant',
        label: headerLocales.labelVariant,
        type: 'radio',
        defaultValue: 'A',
        options: [
          { label: headerLocales.labelA, value: 'A' },
          { label: headerLocales.labelB, value: 'B' },
          { label: headerLocales.labelC, value: 'C' },
        ],
        admin: {
          width: '100%',
        },
      },
    ],
  },
  {
    type: 'row',
    fields: [
      {
        name: 'showSiteName',
        label: headerLocales.labelShowSiteName,
        type: 'checkbox',
        defaultValue: false,
      },
      {
        name: 'showSearch',
        label: headerLocales.labelShowSearch,
        type: 'checkbox',
        defaultValue: false,
      },
      {
        name: 'showLanguage',
        label: headerLocales.labelShowLanguage,
        type: 'checkbox',
        defaultValue: false,
      },
      {
        name: 'showCurrency',
        label: headerLocales.labelShowCurrency,
        type: 'checkbox',
        defaultValue: true,
      },
      {
        name: 'showCart',
        label: headerLocales.labelShowCart,
        type: 'checkbox',
        defaultValue: true,
      },
      {
        name: 'showThemeModes',
        label: headerLocales.labelShowThemeModes,
        type: 'checkbox',
        defaultValue: true,
      },
      {
        name: 'showNotifications',
        label: headerLocales.labelShowNotifications,
        type: 'checkbox',
        defaultValue: true,
      },
    ],
  },
  {
    name: 'navItems',
    label: headerLocales.labelNavItems,
    type: 'array',
    fields: [
      link({
        appearances: false,
      }),
      {
        name: 'children',
        label: headerLocales.labelSubmenuItems,
        type: 'array',
        maxRows: 12,
        fields: [
          link({
            appearances: false,
          }),
          {
            name: 'description',
            label: headerLocales.labelItemDescription,
            type: 'text',
            localized: true,
            admin: {
              description: headerLocales.descriptionItemDescription,
            },
          },
        ],
        admin: {
          initCollapsed: true,
          isSortable: true,
          description: headerLocales.descriptionSubmenuItems,
          components: {
            RowLabel: '@bunyaan/asaas/admin/HeaderRowLabel#RowLabel',
          },
        },
      },
    ],
    maxRows: 12,
    admin: {
      width: '100%',
      initCollapsed: true,
      isSortable: true,
      description: headerLocales.descriptionNavItems,
      components: {
        RowLabel: '@bunyaan/asaas/admin/HeaderRowLabel#RowLabel',
      },
    },
  },
  {
    name: 'ctas',
    label: headerLocales.labelCtas,
    type: 'array',
    fields: [
      buttonField(),
      {
        name: 'visibility',
        label: headerLocales.labelVisibility,
        type: 'select',
        defaultValue: 'all',
        options: [
          {
            label: headerLocales.labelAll,
            value: 'all',
          },
          {
            label: headerLocales.labelLoggedIn,
            value: 'loggedIn',
          },
          {
            label: headerLocales.labelLoggedOut,
            value: 'loggedOut',
          },
        ],
        admin: {
          description: headerLocales.descriptionControlsWhichUsers,
        },
      },
    ],
    maxRows: 6,
    admin: {
      width: '100%',
      initCollapsed: true,
      isSortable: true,
      components: {
        RowLabel: '@bunyaan/asaas/admin/HeaderRowLabel#RowLabel',
      },
    },
  },
]

export interface HeaderGlobalOptions {
  /**
   * Whether the Header global is enabled. Set to false to disable/hide.
   * @default true
   */
  enabled?: boolean
  /**
   * Hide the Header global from the Payload Admin UI navigation.
   * @default false
   */
  hidden?: boolean
  /**
   * Pass a full Payload `GlobalConfig` reference defined in your app (e.g. `src/globals/Header/config.ts`)
   * to replace the default Header schema cleanly without writing inline fields in `payload.config.ts`.
   */
  config?: GlobalConfig
  /**
   * Optional React component reference to register as the frontend Header override.
   * For Next.js App Router, passing the UI component in `app/(frontend)/layout.tsx`
   * (`<AsaasLayout headerComponent={CustomHeader} />` or `header={<CustomHeader />}`)
   * is recommended to keep React UI code out of `payload.config.ts` and Payload CLI scripts.
   */
  component?: React.ComponentType<any>
  /**
   * Automatically attach Next.js `revalidateTag('global_<slug>')` `afterChange` hook
   * when replacing the Header global with a custom `GlobalConfig` so `getHeaderData()` stays fresh.
   * @default true
   */
  revalidate?: boolean
  /**
   * Custom fields:
   * - Supply an array to completely replace the default header fields.
   * - Supply a callback `(defaultFields: Field[]) => Field[]` to add, remove, or modify fields.
   */
  fields?: Field[] | ((defaultFields: Field[]) => Field[])
  /**
   * Convenience shorthand to append extra custom fields to the header fields.
   */
  extraFields?: Field[]
  /**
   * Additional or overriding hooks for the Header global.
   */
  hooks?: GlobalConfig['hooks']
  /**
   * Access control overrides for the Header global.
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
 * Accepted forms for `asaasPlugin({ header })`:
 * - A custom Payload `GlobalConfig` reference (`header: CustomHeaderConfig`)
 * - An options object (`header: { config, component, extraFields, fields, ... }`)
 * - `false` to hide/disable the built-in Header global
 */
export type HeaderGlobalOption = HeaderGlobalOptions | GlobalConfig | false

function mergeHookArrays<T>(
  baseHooks?: T[],
  optionHooks?: T[],
  extraHooks?: T[],
): T[] | undefined {
  const merged: T[] = []
  for (const list of [baseHooks, optionHooks, extraHooks]) {
    if (!Array.isArray(list)) continue
    for (const item of list) {
      if (item && !merged.includes(item)) {
        merged.push(item)
      }
    }
  }
  return merged.length > 0 ? merged : undefined
}

export function mergeGlobalHooks(
  baseHooks?: GlobalConfig['hooks'],
  optionHooks?: GlobalConfig['hooks'],
  revalidationHook?: NonNullable<GlobalConfig['hooks']>['afterChange'] extends (infer U)[] | undefined
    ? U
    : never,
): NonNullable<GlobalConfig['hooks']> {
  const beforeValidate = mergeHookArrays(baseHooks?.beforeValidate, optionHooks?.beforeValidate)
  const beforeChange = mergeHookArrays(baseHooks?.beforeChange, optionHooks?.beforeChange)
  const afterChange =
    mergeHookArrays(
      baseHooks?.afterChange,
      optionHooks?.afterChange,
      revalidationHook ? [revalidationHook] : undefined,
    ) || []
  const afterRead = mergeHookArrays(baseHooks?.afterRead, optionHooks?.afterRead)

  return {
    ...(baseHooks || {}),
    ...(optionHooks || {}),
    ...(beforeValidate ? { beforeValidate } : {}),
    ...(beforeChange ? { beforeChange } : {}),
    afterChange,
    ...(afterRead ? { afterRead } : {}),
  }
}

/**
 * Factory function to build or wrap the Header GlobalConfig.
 * Accepts a full custom `GlobalConfig` reference, a `HeaderGlobalOptions` object, or `false`.
 */
export function buildHeaderGlobal(input: HeaderGlobalOption = {}): GlobalConfig {
  if (input === false) {
    return buildHeaderGlobal({ enabled: false })
  }

  const customConfig: GlobalConfig | undefined = isGlobalConfig(input) ? input : input.config
  const options: HeaderGlobalOptions = isGlobalConfig(input) ? {} : input

  const slug = customConfig?.slug || 'header'
  const isHidden =
    options.hidden === true || options.enabled === false || customConfig?.admin?.hidden === true
  const shouldRevalidate = options.revalidate !== false

  let resolvedFields: Field[] = [...(customConfig ? customConfig.fields || [] : headerFields)]
  if (typeof options.fields === 'function') {
    resolvedFields = options.fields(resolvedFields)
  } else if (Array.isArray(options.fields)) {
    resolvedFields = options.fields
  }
  if (options.extraFields && options.extraFields.length > 0) {
    resolvedFields = [...resolvedFields, ...options.extraFields]
  }

  const revalidationHook = shouldRevalidate
    ? slug === 'header'
      ? revalidateHeader
      : createRevalidateGlobalHook(slug)
    : undefined

  const baseConfig: GlobalConfig = {
    ...(customConfig || {}),
    slug,
    label: customConfig?.label ?? headerLocales.labelHeader,
    admin: {
      group: headerLocales.groupGlobals,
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

export const Header: GlobalConfig = buildHeaderGlobal()
