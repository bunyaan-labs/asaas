// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, fireEvent, waitFor, act } from '@testing-library/react'
import { AppRouterContext } from 'next/dist/shared/lib/app-router-context.shared-runtime'
import {
  PathnameContext,
  SearchParamsContext,
  PathParamsContext,
} from 'next/dist/shared/lib/hooks-client-context.shared-runtime'

import { buildLexicalEditor } from '@/payload-config/plugins/defaultLexical'
import {
  RootProvider,
  EntityVisibilityProvider,
  DocumentInfoProvider,
  EditDepthProvider,
  Form,
} from '@payloadcms/ui'
import {
  RichTextField,
  ParagraphFeatureClient,
  BoldFeatureClient,
  ItalicFeatureClient,
  UnderlineFeatureClient,
  StrikethroughFeatureClient,
  InlineCodeFeatureClient,
  AlignFeatureClient,
  IndentFeatureClient,
  UnorderedListFeatureClient,
  OrderedListFeatureClient,
  ChecklistFeatureClient,
  BlockquoteFeatureClient,
  HorizontalRuleFeatureClient,
  InlineToolbarFeatureClient,
  FixedToolbarFeatureClient,
  HeadingFeatureClient,
  LinkFeatureClient,
  UploadFeatureClient,
  BlocksFeatureClient,
} from '@payloadcms/richtext-lexical/client'

const clientMap: Record<string, any> = {
  ParagraphFeatureClient,
  BoldFeatureClient,
  ItalicFeatureClient,
  UnderlineFeatureClient,
  StrikethroughFeatureClient,
  InlineCodeFeatureClient,
  AlignFeatureClient,
  IndentFeatureClient,
  UnorderedListFeatureClient,
  OrderedListFeatureClient,
  ChecklistFeatureClient,
  BlockquoteFeatureClient,
  HorizontalRuleFeatureClient,
  InlineToolbarFeatureClient,
  FixedToolbarFeatureClient,
  HeadingFeatureClient,
  LinkFeatureClient,
  UploadFeatureClient,
  BlocksFeatureClient,
}

function createTestConfig() {
  return {
    admin: {
      autoLogin: false,
      routes: {
        account: '/account',
        createFirstUser: '/create-first-user',
        forgot: '/forgot',
        inactivity: '/inactivity',
        login: '/login',
        logout: '/logout',
        reset: '/reset',
        unauthorized: '/unauthorized',
      },
      user: 'users',
    },
    blocksMap: {},
    collections: [
      { slug: 'users', admin: { useAsTitle: 'email' }, fields: [{ name: 'email', type: 'email' }] },
      {
        slug: 'products',
        admin: { useAsTitle: 'title' },
        fields: [{ name: 'description', type: 'richText' }],
      },
      {
        slug: 'pages',
        admin: { useAsTitle: 'title', enableRichTextLink: true, enableRichTextRelationship: true },
        fields: [{ name: 'title', type: 'text' }],
      },
      {
        slug: 'page-media',
        admin: { useAsTitle: 'alt', enableRichTextRelationship: true },
        fields: [{ name: 'alt', type: 'text' }],
        upload: { staticDir: 'media/pages' },
      },
      {
        slug: 'richtext-media',
        admin: { useAsTitle: 'alt', enableRichTextRelationship: true },
        fields: [{ name: 'alt', type: 'text' }],
        upload: { staticDir: 'media/richtext' },
      },
      {
        slug: 'product-media',
        admin: { useAsTitle: 'alt', enableRichTextRelationship: true },
        fields: [{ name: 'alt', type: 'text' }],
        upload: { staticDir: 'media/products' },
      },
      {
        slug: 'profile-media',
        admin: { useAsTitle: 'alt', enableRichTextRelationship: true },
        fields: [{ name: 'alt', type: 'text' }],
        upload: { staticDir: 'media/profiles' },
      },
    ],
    globals: [],
    i18n: { translations: {} },
    localization: false,
    routes: {
      admin: '/admin',
      api: '/api',
      graphQL: '/api/graphql',
      graphQLPlayground: '/api/graphql-playground',
    },
    serverURL: 'http://localhost:3030',
  }
}

describe('RichText Fixed Toolbar Upload & Controls', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation((q: string) => ({
        matches: false,
        media: q,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    })
    ;(globalThis as any).IntersectionObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords() {
        return []
      }
    }
    ;(globalThis as any).ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
    ;(globalThis as any).fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ docs: [], totalDocs: 0, limit: 10, page: 1, totalPages: 1 }),
    })
  })

  it('promotes the Upload (image) button directly onto the fixed toolbar, opens the upload drawer on click, and stays enabled', async () => {
    const editor = buildLexicalEditor()
    const clientConfig: any = createTestConfig()
    const adapter = await editor({ config: clientConfig, isRoot: true, parentIsLocalized: false })

    const clientFeatures: Record<string, any> = {}
    ;(Array.from(adapter.editorConfig.resolvedFeatureMap.entries()) as [string, any][]).forEach(
      ([key, feat], order) => {
        if (!feat.ClientFeature) return
        const exportName = feat.ClientFeature.split('#')[1]
        const provider = clientMap[exportName]
        clientFeatures[key] = {
          clientFeatureProvider: provider,
          clientFeatureProps: {
            ...(feat.clientFeatureProps || {}),
            featureKey: key,
            order,
          },
        }
      },
    )

    const featureClientSchemaMap: any = { blocks: {} }
    for (const b of adapter.editorConfig.resolvedFeatureMap.get('blocks')
      ?.sanitizedServerFeatureProps?.blocks || []) {
      featureClientSchemaMap.blocks[
        `products.description.lexical_internal_feature.blocks.lexical_blocks.${b.slug}`
      ] = [{ blocks: [b] }]
    }
    for (const b of adapter.editorConfig.resolvedFeatureMap.get('blocks')
      ?.sanitizedServerFeatureProps?.inlineBlocks || []) {
      featureClientSchemaMap.blocks[
        `products.description.lexical_internal_feature.blocks.lexical_inline_blocks.${b.slug}`
      ] = [{ blocks: [b] }]
    }

    const permissions: any = {
      collections: {
        products: { create: true, read: true, update: true, delete: true },
        'richtext-media': { create: true, read: true, update: true, delete: true },
        'product-media': { create: true, read: true, update: true, delete: true },
        'page-media': { create: true, read: true, update: true, delete: true },
      },
      globals: {},
    }

    const visibleEntities: any = {
      collections: ['users', 'products', 'pages', 'page-media', 'richtext-media', 'product-media'],
      globals: [],
    }

    const { container } = render(
      React.createElement(
        AppRouterContext.Provider,
        {
          value: {
            back: vi.fn(),
            forward: vi.fn(),
            refresh: vi.fn(),
            hmrRefresh: vi.fn(),
            push: vi.fn(),
            replace: vi.fn(),
            prefetch: vi.fn(),
          } as any,
        },
        React.createElement(
          PathnameContext.Provider,
          { value: '/admin/collections/products/p1' },
          React.createElement(
            SearchParamsContext.Provider,
            { value: new URLSearchParams() },
            React.createElement(
              PathParamsContext.Provider,
              { value: { segments: ['collections', 'products', 'p1'] } },
              React.createElement(
                RootProvider,
                {
                  config: clientConfig,
                  dateFNSKey: 'en-US',
                  fallbackLang: 'en',
                  isNavOpen: false,
                  languageCode: 'en',
                  languageOptions: [{ label: 'English', value: 'en' }],
                  locale: 'en',
                  permissions,
                  serverFunction: async () => ({ state: {} }),
                  switchLanguageServerAction: async () => {},
                  theme: 'light',
                  translations: {},
                  user: { id: 'u1', email: 'admin@example.com', roles: ['admin'] } as any,
                } as any,
                React.createElement(
                  EntityVisibilityProvider,
                  { visibleEntities } as any,
                  React.createElement(
                    EditDepthProvider,
                    null,
                    React.createElement(
                      DocumentInfoProvider,
                      {
                        id: 'p1',
                        collectionSlug: 'products',
                        hasSavePermission: true,
                        hasPublishPermission: true,
                        docPermissions: {
                          create: true,
                          read: true,
                          update: true,
                          delete: true,
                        } as any,
                        initialState: {
                          description: {
                            initialValue: null,
                            passesCondition: true,
                            valid: true,
                            value: null,
                          },
                        },
                      } as any,
                      React.createElement(
                        Form,
                        {
                          fields: [{ name: 'description', type: 'richText' }],
                          initialState: {
                            description: {
                              initialValue: null,
                              passesCondition: true,
                              valid: true,
                              value: null,
                            },
                          },
                        } as any,
                        React.createElement(RichTextField, {
                          admin: {},
                          clientFeatures,
                          featureClientSchemaMap,
                          field: {
                            name: 'description',
                            label: 'Description',
                            type: 'richText',
                          } as any,
                          path: 'description',
                          schemaPath: 'products.description',
                        } as any),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    )

    await waitFor(() => {
      expect(container.querySelector('.fixed-toolbar')).not.toBeNull()
    })

    // Upload should be rendered as a direct top-level toolbar button, not hidden inside a '+' dropdown
    expect(container.querySelector('button[data-dropdown-key="add"]')).toBeNull()
    const uploadBtn = container.querySelector(
      'button[data-button-key="upload"]',
    ) as HTMLButtonElement | null
    expect(uploadBtn).not.toBeNull()
    expect(uploadBtn?.disabled).toBe(false)
    expect(uploadBtn?.className).not.toContain('disabled')

    // Click Upload button directly and confirm the list drawer opens without disabling the button
    await act(async () => {
      fireEvent.mouseDown(uploadBtn!)
      fireEvent.click(uploadBtn!)
      fireEvent.mouseUp(document)
    })

    await waitFor(() => {
      expect(document.body.querySelectorAll('[class*="drawer"]').length).toBeGreaterThan(0)
    })

    expect(uploadBtn?.disabled).toBe(false)
    expect(uploadBtn?.className).not.toContain('disabled')

    // Link / indentDecrease become visually disabled when no text/indented node is selected, while Upload remains active
    await act(async () => {
      const linkBtn = container.querySelector('button[data-button-key="link"]') as HTMLButtonElement
      fireEvent.mouseDown(linkBtn)
      fireEvent.click(linkBtn)
      fireEvent.mouseUp(document)
    })

    await waitFor(() => {
      expect(container.querySelector('button[data-button-key="link"]')?.className).toContain(
        'disabled',
      )
      expect(uploadBtn?.className).not.toContain('disabled')
    })
  })
})
