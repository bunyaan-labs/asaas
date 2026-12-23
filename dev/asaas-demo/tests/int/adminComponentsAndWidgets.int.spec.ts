import { describe, it, expect, beforeEach } from 'vitest'
import type { Config, CollectionConfig } from 'payload'

// 1. Root package imports
import {
  // Relational Media Preview
  RelationalMediaPreview,
  RelationalMediaPreviewClient,
  relationalMediaPreviewField,
  type RelationalMediaPreviewFieldOptions,

  // Widget Registry & Types
  registerQuickAction,
  registerQuickActions,
  getRegisteredQuickActions,
  resetQuickActions,
  registerQuickStat,
  registerQuickStats,
  getRegisteredQuickStats,
  resetQuickStats,
  resolveLocalizedLabel,
  type QuickActionItem,
  type QuickStatItem,
  type QuickStatDetail,
  type DashboardWidgetCustomizations,

  // Master Plugin
  asaasPlugin,
} from '@bunyaan/asaas'

// 2. Subpath imports verification
import * as AdminSubpath from '@bunyaan/asaas/admin'
import * as FieldsSubpath from '@bunyaan/asaas/fields'
import { Contacts } from '../../../../plugins/asaas/src/content/collections/contacts'

describe('Admin UI Components & Dashboard Widgets Customization', () => {
  beforeEach(() => {
    resetQuickActions()
    resetQuickStats()
  })

  describe('RelationalMediaPreview UI Field Generator', () => {
    it('is exported from root @bunyaan/asaas, @bunyaan/asaas/fields, and @bunyaan/asaas/admin', () => {
      expect(typeof relationalMediaPreviewField).toBe('function')
      expect(typeof FieldsSubpath.relationalMediaPreviewField).toBe('function')
      expect(typeof AdminSubpath.relationalMediaPreviewField).toBe('function')
      expect(RelationalMediaPreview).toBeDefined()
      expect(AdminSubpath.RelationalMediaPreview).toBeDefined()
      expect(RelationalMediaPreviewClient).toBeDefined()
      expect(AdminSubpath.RelationalMediaPreviewClient).toBeDefined()
    })

    it('generates a valid Payload UI field with default naming and component path', () => {
      const field = relationalMediaPreviewField({
        relationTo: 'media',
        targetField: 'gallery',
        relationField: 'image',
      })

      expect(field.type).toBe('ui')
      expect((field as any).name).toBe('galleryPreview')
      expect((field as any).custom?.relationTo).toBe('media')
      expect((field as any).custom?.targetField).toBe('gallery')
      expect((field as any).custom?.relationField).toBe('image')
      expect((field as any).admin?.components?.Field).toBe(
        '@bunyaan/asaas/admin/RelationalMediaPreview#RelationalMediaPreview',
      )
    })

    it('supports custom name, label, title, and custom component path override', () => {
      const field = relationalMediaPreviewField({
        name: 'customPreviewField',
        label: { en: 'Attached Files Preview', ar: 'معاينة الملفات المرفقة' },
        title: { en: 'Live Document Lightbox', ar: 'عارض الوثائق' },
        relationTo: 'invoices',
        targetField: 'documents',
        component: '@bunyaan/asaas/admin/RelationalMediaPreview#RelationalMediaPreview',
        admin: {
          width: '50%',
        },
        custom: {
          extraProp: 'testValue',
        },
      })

      expect((field as any).name).toBe('customPreviewField')
      expect((field as any).label).toEqual({
        en: 'Attached Files Preview',
        ar: 'معاينة الملفات المرفقة',
      })
      expect((field as any).custom?.title).toEqual({
        en: 'Live Document Lightbox',
        ar: 'عارض الوثائق',
      })
      expect((field as any).custom?.extraProp).toBe('testValue')
      expect((field as any).admin?.width).toBe('50%')
      expect((field as any).admin?.components?.Field).toBe(
        '@bunyaan/asaas/admin/RelationalMediaPreview#RelationalMediaPreview',
      )
    })

    it('is seamlessly integrated into the Contacts collection for attachments', () => {
      expect(Contacts.fields).toBeDefined()
      const previewField = Contacts.fields.find(
        (f) => 'name' in f && f.name === 'attachmentsPreview',
      )
      expect(previewField).toBeDefined()
      expect(previewField?.type).toBe('ui')
      expect((previewField as any)?.custom?.relationTo).toBe('contact-media')
      expect((previewField as any)?.custom?.targetField).toBe('attachments')
      expect((previewField as any)?.custom?.relationField).toBe('attachment')
    })
  })

  describe('Quick Actions Dashboard Widget Registry', () => {
    it('registers and retrieves custom quick action tiles', () => {
      expect(getRegisteredQuickActions()).toHaveLength(0)

      registerQuickAction({
        id: 'new-doctor',
        label: { en: 'Add Doctor', ar: 'إضافة طبيب' },
        href: '/admin/collections/doctors/create',
        icon: '🩺',
        order: 15,
      })

      const actions = getRegisteredQuickActions()
      expect(actions).toHaveLength(1)
      expect(actions[0].id).toBe('new-doctor')
      expect(actions[0].icon).toBe('🩺')
      expect(actions[0].order).toBe(15)
    })

    it('registers multiple quick action items at once', () => {
      registerQuickActions([
        {
          id: 'action-1',
          label: 'Action 1',
          href: '/admin/action-1',
        },
        {
          id: 'action-2',
          label: 'Action 2',
          href: '/admin/action-2',
        },
      ])

      expect(getRegisteredQuickActions()).toHaveLength(2)
      resetQuickActions()
      expect(getRegisteredQuickActions()).toHaveLength(0)
    })

    it('resolves localized labels accurately for strings and dictionaries', () => {
      expect(resolveLocalizedLabel('Simple Label', 'en')).toBe('Simple Label')
      expect(resolveLocalizedLabel('Simple Label', 'ar')).toBe('Simple Label')

      const multilingual = { en: 'Create Order', ar: 'إنشاء طلب' }
      expect(resolveLocalizedLabel(multilingual, 'en')).toBe('Create Order')
      expect(resolveLocalizedLabel(multilingual, 'ar')).toBe('إنشاء طلب')
      expect(resolveLocalizedLabel(multilingual, 'fr')).toBe('Create Order') // fallback to en
      expect(resolveLocalizedLabel(null as any, 'en')).toBe('')
    })
  })

  describe('Quick Stats / Summary Dashboard Widget Registry', () => {
    it('registers and retrieves custom stat cards with metrics and details', () => {
      expect(getRegisteredQuickStats()).toHaveLength(0)

      const stat: QuickStatItem = {
        id: 'doctors-stat',
        label: { en: 'Doctors', ar: 'الأطباء' },
        collection: 'doctors',
        icon: '🩺',
        color: 'cyan',
        order: 25,
        where: { active: { equals: true } },
        details: [
          {
            label: { en: 'On Duty', ar: 'على رأس العمل' },
            where: { onDuty: { equals: true } },
          },
          {
            label: { en: 'On Leave', ar: 'في إجازة' },
            value: 3,
          },
        ],
      }

      registerQuickStat(stat)
      const stats = getRegisteredQuickStats()
      expect(stats).toHaveLength(1)
      expect(stats[0].id).toBe('doctors-stat')
      expect(stats[0].color).toBe('cyan')
      expect(stats[0].details).toHaveLength(2)

      resetQuickStats()
      expect(getRegisteredQuickStats()).toHaveLength(0)
    })

    it('supports custom dynamic count and value functions on stat items', async () => {
      const mockPayload: any = {
        count: async ({ collection }: any) => ({ totalDocs: collection === 'tickets' ? 42 : 0 }),
      }

      const stat: QuickStatItem = {
        id: 'support-tickets',
        label: 'Tickets',
        value: async (payload) => {
          const res = await payload.count({ collection: 'tickets' as any })
          return res.totalDocs
        },
      }

      registerQuickStat(stat)
      const registered = getRegisteredQuickStats()[0]
      expect(typeof registered.value).toBe('function')

      if (typeof registered.value === 'function') {
        const val = await registered.value(mockPayload)
        expect(val).toBe(42)
      }
    })
  })

  describe('Asaas Plugin Options & Runtime Custom Storage', () => {
    it('stores dashboard widget customizations on config.custom and registers items', async () => {
      const customAction: QuickActionItem = {
        id: 'export-data',
        label: 'Export Analytics',
        href: '/admin/export',
        icon: '📥',
      }

      const customStat: QuickStatItem = {
        id: 'leads',
        label: 'Marketing Leads',
        collection: 'leads',
        icon: '🎯',
        color: 'orange',
      }

      const baseConfig = {
        collections: [
          {
            slug: 'users',
            fields: [],
          },
        ],
      } as unknown as Config

      const plugin = asaasPlugin({
        licenseKey: 'test-license-key',
        quickActions: [customAction],
        quickStats: [customStat],
        filterQuickActions: (action) => action.id !== 'obsolete-action',
        filterQuickStats: (stat) => stat.id !== 'hidden-stat',
      })

      const resolvedConfig = await plugin(baseConfig)

      // Verify config.custom.dashboardOptions
      const dashboardOptions = (resolvedConfig.custom as any)?.dashboardOptions
      expect(dashboardOptions).toBeDefined()
      expect(dashboardOptions.quickActions).toHaveLength(1)
      expect(dashboardOptions.quickActions[0].id).toBe('export-data')
      expect(dashboardOptions.quickStats).toHaveLength(1)
      expect(dashboardOptions.quickStats[0].id).toBe('leads')
      expect(typeof dashboardOptions.filterQuickActions).toBe('function')
      expect(typeof dashboardOptions.filterQuickStats).toBe('function')

      // Verify registry contains the registered items
      const registeredActions = getRegisteredQuickActions()
      expect(registeredActions.some((a) => a.id === 'export-data')).toBe(true)

      const registeredStats = getRegisteredQuickStats()
      expect(registeredStats.some((s) => s.id === 'leads')).toBe(true)
    })

    it('accepts dashboard options inside admin.dashboard configuration', async () => {
      const baseConfig = {
        collections: [{ slug: 'users', fields: [] }],
      } as unknown as Config

      const plugin = asaasPlugin({
        licenseKey: 'test-license-key',
        admin: {
          dashboard: {
            quickActions: [
              {
                id: 'admin-action',
                label: 'Admin Action',
                href: '/admin/settings',
              },
            ],
            quickSummary: [
              {
                id: 'admin-stat',
                label: 'System Load',
                value: '99%',
              },
            ],
          },
        },
      })

      const resolvedConfig = await plugin(baseConfig)
      const dashboardOptions = (resolvedConfig.custom as any)?.dashboardOptions
      expect(dashboardOptions).toBeDefined()
      expect(dashboardOptions.quickActions[0].id).toBe('admin-action')
      expect(dashboardOptions.quickSummary[0].id).toBe('admin-stat')
    })
  })
})
