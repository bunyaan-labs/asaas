import { payloadReserve } from 'payload-reserve'
import { textToLexicalDescription } from '@/seed/migrateDescriptions'
import type { CollectionAfterDeleteHook, Config, Field, Plugin } from 'payload'
import { categoryField } from '@bunyaan/payload-categorization'
import { deepMerge } from '@/core/utils/deepMerge'
import { anyone, adminOrEditor, getRoleChecks, generatePreviewPath } from '@/core'
import {
  sendBookingConfirmationNotification,
  sendBookingCancellationNotification,
} from '@/reservations/services/bookingNotifications.service'
import { validatePositiveNumber, validateNumberBounds } from '@/core'
import { populatePricing } from '@/ecommerce/hooks/populatePricing'
import {
  currencyPricingFields,
  buildCurrencyTriadForceSelect,
} from '@/payments/fields/payableFields'
import { normalizeServicePaymentMode } from './utils/servicePayment'
import {
  invalidateCacheOnHoldChange,
  invalidateCacheOnReservationChange,
  invalidateCacheOnScheduleChange,
  invalidateCacheOnServiceChange,
} from './hooks/invalidateAvailabilityCache'

/**
 * payload-reserve configuration for the Asaas Foundation.
 *
 * Provides enterprise-grade reservation, scheduling, resource allocation, and
 * booking management tailored for multi-industry use cases:
 *  - Clinics & Medical Centers (Doctors, Consultation Rooms, Equipment)
 *  - Beauty Salons & Spas (Stylists, Barber Chairs, Treatment Suites)
 *  - Hotels & Resorts (Rooms, Suites, Villas)
 *  - Restaurants & Lounges (Dining Tables, VIP Booths, Outdoor Patios)
 *  - Events & Workshops (Venues, Class Seats, Instructors)
 *  - Individual Freelancers, Consultants & Coaches
 *
 * Fully integrated with:
 *  - Asaas Users (`users`)
 *  - Dedicated Upload Media (`service-media`)
 *  - Multi-Currency Payment Engine & Deposit Rules (Full, Deposit, Pay on Arrival)
 *  - Twilio SMS & Nodemailer Email Notifications
 *  - Bilingual Admin UI & Storefront (EN / AR + RTL)
 *
 * Docs: https://github.com/elghaied/payload-reserve
 */

const ADMIN_GROUP = 'Bookings'

export const defaultReservePluginOptions: NonNullable<Parameters<typeof payloadReserve>[0]> = {
  // Use the existing Asaas users collection as the auth/customer collection
  userCollection: 'users',

  // Accept reservations from non-authenticated visitors
  allowGuestBooking: true,

  // Access configuration: public read for services, resources, schedules; public create for guest reservations
  access: {
    services: {
      read: anyone,
      create: adminOrEditor,
      update: adminOrEditor,
      delete: adminOrEditor,
    },
    resources: {
      read: anyone,
      create: adminOrEditor,
      update: adminOrEditor,
      delete: adminOrEditor,
    },
    schedules: {
      read: anyone,
      create: adminOrEditor,
      update: adminOrEditor,
      delete: adminOrEditor,
    },
    reservations: {
      read: ({ req }) => {
        if (!req.user) return false
        if (getRoleChecks().isAdmin(req.user) || getRoleChecks().isEditor(req.user)) return true
        return {
          customer: {
            equals: req.user.id,
          },
        }
      },
      create: anyone,
      update: adminOrEditor,
      delete: adminOrEditor,
    },
  },

  // Resolve scheduling in UTC
  timezone: 'UTC',

  // Block new bookings against services/resources marked active: false
  enforceActive: true,

  // Group all booking-related collections in the admin sidebar
  adminGroup: ADMIN_GROUP,

  // Multi-industry resource types
  resourceTypes: [
    'staff',
    'doctor',
    'stylist',
    'therapist',
    'coach',
    'room',
    'suite',
    'table',
    'chair',
    'equipment',
    'vehicle',
    'venue',
    'other',
  ],

  // Configurable leave/exception types
  leaveTypes: [
    'vacation',
    'sick',
    'personal',
    'closure',
    'maintenance',
    'holiday',
    'training',
    'other',
  ],

  // Short-lived slot holds to prevent double-booking during checkout
  slotHolds: {
    enabled: true,
    ttlMinutes: 5,
  },

  // Default buffer time in minutes between consecutive reservations
  defaultBufferTime: 15,

  // Hours of notice required before cancellation (self-service guest cancellation token)
  cancellationNoticePeriod: 2,

  // ── Per-Collection Overrides & Field Extensions ──────────────────────────
  collectionOverrides: {
    services: {
      access: {
        read: anyone,
        create: adminOrEditor,
        update: adminOrEditor,
        delete: adminOrEditor,
      },
      admin: {
        useAsTitle: 'name',
        group: ADMIN_GROUP,
        preview: (data: any, { req }: any) =>
          generatePreviewPath({
            slug: (data?.slug || data?.id) as string,
            collection: 'services',
            req,
          }),
        defaultColumns: ['name', 'thumbnail', 'businessType', 'duration', 'active', 'updatedAt'],
      },
      fields: () => [
        {
          type: 'tabs',
          tabs: [
            // ── Tab 1: Basic Info & Media ───────────────────────────────────
            {
              label: { en: 'Basic Info & Media', ar: 'المعلومات الأساسية والوسائط' },
              fields: [
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'name',
                      type: 'text',
                      localized: true,
                      label: { en: 'Service Title', ar: 'عنوان الخدمة' },
                      required: true,
                      maxLength: 200,
                      admin: {
                        width: '70%',
                        placeholder: 'e.g. Comprehensive Consultation, Deluxe Suite, Haircut',
                      },
                    } as Field,
                    {
                      name: 'businessType',
                      type: 'select',
                      defaultValue: 'general',
                      label: { en: 'Booking Model', ar: 'نوع الحجز' },
                      admin: {
                        width: '30%',
                      },
                      options: [
                        {
                          label: { en: 'Clinic / Medical Practice', ar: 'عيادة / مركز طبي' },
                          value: 'clinic',
                        },
                        {
                          label: {
                            en: 'Beauty Salon & Spa / Barbershop',
                            ar: 'صالون تجميل / حلاقة / سبا',
                          },
                          value: 'salon',
                        },
                        {
                          label: { en: 'Hotel & Hospitality', ar: 'فندق / إقامة' },
                          value: 'hotel',
                        },
                        {
                          label: { en: 'Restaurant & Lounge', ar: 'مطعم / كافيه' },
                          value: 'restaurant',
                        },
                        {
                          label: { en: 'Event / Workshop / Class', ar: 'فعالية / ورشة عمل' },
                          value: 'event',
                        },
                        {
                          label: { en: 'Consultation & Coaching', ar: 'استشارة / تدريب' },
                          value: 'consultation',
                        },
                        { label: { en: 'General Appointment', ar: 'موعد عام' }, value: 'general' },
                      ],
                    } as Field,
                  ],
                },
                {
                  type: 'row',
                  fields: [
                    categoryField({
                      rootSlug: 'services',
                      name: 'category',
                      hasMany: false,
                      required: false,
                      label: { en: 'Category', ar: 'التصنيف' },
                      admin: { width: '35%' },
                    }) as Field,
                  ],
                },
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'featured',
                      type: 'checkbox',
                      defaultValue: false,
                      label: {
                        en: 'Feature on Homepage & Booking Blocks',
                        ar: 'إبراز الخدمة في الصفحة الرئيسية ونماذج الحجز',
                      },
                      admin: { width: '50%' },
                    } as Field,
                    {
                      name: 'badge',
                      type: 'text',
                      localized: true,
                      label: { en: 'Highlight Badge Text', ar: 'شارة ترويجية' },
                      admin: {
                        width: '50%',
                        placeholder: 'e.g. "Most Popular", "Recommended", "Top Rated"',
                      },
                    } as Field,
                  ],
                },
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'thumbnail',
                      type: 'upload',
                      relationTo: 'service-media' as any,
                      label: { en: 'Main Cover Thumbnail', ar: 'صورة الغلاف الرئيسية' },
                      admin: {
                        width: '50%',
                        description: {
                          en: 'Main image displayed on cards and headers',
                          ar: 'الصورة الرئيسية التي تظهر في بطاقات وقوائم الخدمة',
                        },
                        components: {
                          Cell: '@bunyaan/asaas/admin/ServiceThumbnailCell#ServiceThumbnailCell',
                        },
                      },
                    } as Field,
                    {
                      name: 'gallery',
                      type: 'upload',
                      relationTo: 'service-media' as any,
                      hasMany: true,
                      label: { en: 'Gallery Media', ar: 'معرض صور إضافية' },
                      admin: {
                        width: '50%',
                      },
                    } as Field,
                  ],
                },
                {
                  name: 'shortDescription',
                  type: 'textarea',
                  localized: true,
                  label: {
                    en: 'Short Description (Card Teaser)',
                    ar: 'وصف موجز (يظهر في البطاقات)',
                  },
                  admin: {
                    description: {
                      en: 'Short teaser displayed on service cards and search previews (max 200 chars)',
                      ar: 'وصف تسويقي موجز يظهر على بطاقات الخدمة ونتائج البحث',
                    },
                  },
                } as Field,
                {
                  name: 'description',
                  type: 'richText',
                  label: {
                    en: 'Full Service Details & Description',
                    ar: 'تفاصيل وشرح الخدمة الكامل',
                  },
                  localized: true,
                  hooks: {
                    afterRead: [
                      ({ value }) => {
                        if (typeof value === 'string') {
                          return value.trim() ? textToLexicalDescription(value) : undefined
                        }
                        return value
                      },
                    ],
                  },
                } as Field,
              ],
            },

            // ── Tab 2: Duration & Rules ─────────────────────────────────────
            {
              label: { en: 'Duration & Booking Rules', ar: 'المدة وقواعد الحجز' },
              fields: [
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'duration',
                      type: 'number',
                      label: { en: 'Appointment Duration (Minutes)', ar: 'مدة الموعد (بالدقائق)' },
                      min: 1,
                      validate: validatePositiveNumber('Duration'),
                      required: true,
                      admin: {
                        width: '50%',
                        placeholder: '45',
                        description: {
                          en: 'Length of each appointment slot in minutes (e.g. 30, 45, 60)',
                          ar: 'مدة الجلسة أو الموعد بالدقائق',
                        },
                        components: {
                          Cell: '@bunyaan/asaas/admin/ServiceDurationCell#ServiceDurationCell',
                        },
                      },
                    } as Field,
                    {
                      name: 'durationType',
                      type: 'select',
                      defaultValue: 'fixed',
                      label: { en: 'Duration Type', ar: 'نوع مدة الحجز' },
                      options: [
                        {
                          label: {
                            en: 'Fixed Duration (Exact Minutes)',
                            ar: 'مدة ثابتة (بالدقائق)',
                          },
                          value: 'fixed',
                        },
                        {
                          label: {
                            en: 'Flexible (Customer Chooses End Time)',
                            ar: 'مدة مرنة (يحددها العميل)',
                          },
                          value: 'flexible',
                        },
                        {
                          label: { en: 'Full Day (Daily Booking)', ar: 'يوم كامل (حجز يومي)' },
                          value: 'full-day',
                        },
                      ],
                      required: true,
                      admin: { width: '50%' },
                    } as Field,
                  ],
                },
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'bufferTimeBefore',
                      type: 'number',
                      defaultValue: 0,
                      min: 0,
                      max: 1439,
                      validate: validateNumberBounds(0, 1439, 'Buffer Time Before'),
                      label: {
                        en: 'Preparation Buffer Before (Minutes)',
                        ar: 'فترة تحضير قبل الموعد (دقائق)',
                      },
                      admin: {
                        width: '50%',
                        description: {
                          en: 'Buffer added before the appointment for room prep or setup',
                          ar: 'وقت تحضير وتجهيز يسبق الموعد',
                        },
                      },
                    } as Field,
                    {
                      name: 'bufferTimeAfter',
                      type: 'number',
                      defaultValue: 15,
                      min: 0,
                      max: 1439,
                      validate: validateNumberBounds(0, 1439, 'Buffer Time After'),
                      label: {
                        en: 'Turnover / Cleanup Buffer After (Minutes)',
                        ar: 'فترة تنظيف/راحة بعد الموعد (دقائق)',
                      },
                      admin: {
                        width: '50%',
                        description: {
                          en: 'Rest / sanitization time after each appointment before next client can book',
                          ar: 'وقت تعقيم أو راحة يُضاف بعد كل موعد قبل استقبال العميل التالي',
                        },
                      },
                    } as Field,
                  ],
                },
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'leadTimeHours',
                      type: 'number',
                      defaultValue: 2,
                      min: 0,
                      label: {
                        en: 'Minimum Notice Required (Hours in Advance)',
                        ar: 'مهلة الحجز المسبق الدنيا (بالساعات)',
                      },
                      admin: {
                        width: '50%',
                        description: {
                          en: 'How many hours in advance a customer must book (e.g. 2 hours prevents sudden walk-ins)',
                          ar: 'الحد الأدنى من الساعات المطلوبة قبل موعد الحجز لمنع الحجز المفاجئ',
                        },
                      },
                    } as Field,
                    {
                      name: 'allowGuestBooking',
                      type: 'select',
                      defaultValue: 'inherit',
                      label: { en: 'Guest Booking Permission', ar: 'سماح حجز الزوار (بدون حساب)' },
                      options: [
                        {
                          label: { en: 'Inherit Global Default', ar: 'حسب الإعداد العام للنظام' },
                          value: 'inherit',
                        },
                        {
                          label: {
                            en: 'Allowed (No Account Required)',
                            ar: 'مسموح للزوار بدون تسجيل دخول',
                          },
                          value: 'enabled',
                        },
                        {
                          label: { en: 'Require Registered Account', ar: 'يتطلب حساب عميل مسجل' },
                          value: 'disabled',
                        },
                      ],
                      admin: { width: '50%' },
                    } as Field,
                  ],
                },
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'minGuests',
                      type: 'number',
                      defaultValue: 1,
                      min: 1,
                      label: {
                        en: 'Minimum Guests / Units',
                        ar: 'الحد الأدنى لعدد الضيوف / المقاعد',
                      },
                      admin: { width: '50%' },
                    } as Field,
                    {
                      name: 'maxGuests',
                      type: 'number',
                      defaultValue: 1,
                      min: 1,
                      label: {
                        en: 'Maximum Guests / Units',
                        ar: 'الحد الأقصى لعدد الضيوف / المقاعد',
                      },
                      admin: { width: '50%' },
                      validate: (value: any, { siblingData }: any) => {
                        if (
                          value &&
                          siblingData?.minGuests &&
                          Number(value) < Number(siblingData.minGuests)
                        ) {
                          return 'Maximum guests cannot be less than minimum guests'
                        }
                        return true
                      },
                    } as Field,
                  ],
                },
              ],
            },

            // ── Tab 3: Pricing & Payments ───────────────────────────────────
            {
              label: { en: 'Pricing & Payments', ar: 'الأسعار وشروط الدفع' },
              fields: [
                {
                  name: 'paymentRequirement',
                  type: 'radio',
                  defaultValue: 'full',
                  label: { en: 'Payment Requirement', ar: 'شروط ومتطلبات الدفع عند الحجز' },
                  admin: {
                    description: {
                      en: 'Choose whether customers pay in full upfront, pay a deposit now + balance on arrival, book now and pay the full price on arrival, or book a completely free service.',
                      ar: 'اختر آلية الدفع: دفع المبلغ كاملاً عند الحجز، دفع عربون الآن والباقي عند الحضور، حجز مجاني الآن مع دفع كامل السعر عند الحضور، أو خدمة مجانية بالكامل بدون أي رسوم.',
                    },
                  },
                  options: [
                    {
                      label: {
                        en: 'Full Payment Required Upfront',
                        ar: 'دفع كامل المبلغ إلكترونياً مقدماً',
                      },
                      value: 'full',
                    },
                    {
                      label: {
                        en: 'Deposit / Partial Payment Required',
                        ar: 'دفع عربون / دفعة مقدمة جزئية',
                      },
                      value: 'deposit',
                    },
                    {
                      label: {
                        en: 'Book Now, Pay on Arrival (No Online Prepayment)',
                        ar: 'حجز الآن والدفع عند الحضور (بدون دفع إلكتروني)',
                      },
                      value: 'pay_on_arrival',
                    },
                    {
                      label: {
                        en: 'Completely Free Service (No Charge)',
                        ar: 'خدمة مجانية بالكامل (بدون أي رسوم)',
                      },
                      value: 'free',
                    },
                  ],
                } as Field,
                {
                  type: 'row',
                  admin: {
                    condition: (_, siblingData) => siblingData?.paymentRequirement === 'deposit',
                  },
                  fields: [
                    {
                      name: 'depositType',
                      type: 'select',
                      defaultValue: 'fixed',
                      label: { en: 'Deposit Calculation Type', ar: 'نوع حساب العربون' },
                      options: [
                        {
                          label: {
                            en: 'Fixed Amount (e.g. $25.00)',
                            ar: 'مبلغ مالي ثابت (مثال: 25.00)',
                          },
                          value: 'fixed',
                        },
                        {
                          label: {
                            en: 'Percentage of Total (e.g. 20%)',
                            ar: 'نسبة مئوية من إجمالي السعر',
                          },
                          value: 'percentage',
                        },
                      ],
                      admin: { width: '50%' },
                    } as Field,
                    {
                      name: 'depositAmount',
                      type: 'number',
                      label: { en: 'Deposit Value', ar: 'قيمة العربون / الدفعة المقدمة' },
                      min: 0,
                      admin: {
                        width: '50%',
                        placeholder: '25.00',
                        description: {
                          en: 'Enter the deposit in your Store Default Currency (e.g. 25 or 40.00) for Fixed Amount, or 1–100 (e.g. 25) for Percentage.',
                          ar: 'أدخل قيمة العربون مباشرة بعملة المتجر (مثال: 25 أو 40.00) للمبلغ الثابت، أو من 1 إلى 100 (مثال: 25) للنسبة المئوية.',
                        },
                        components: {
                          Field: '@bunyaan/asaas/admin/DepositAmountField#DepositAmountField',
                        },
                      },
                      validate: (value: any, { siblingData }: any) => {
                        if (siblingData?.paymentRequirement !== 'deposit') return true
                        if (value === undefined || value === null || Number(value) <= 0)
                          return 'Deposit amount must be greater than zero'
                        if (siblingData?.depositType === 'percentage') {
                          if (Number(value) <= 0 || Number(value) > 100) {
                            return 'Deposit percentage must be between 1% and 100%'
                          }
                        }
                        return true
                      },
                    } as Field,
                  ],
                },
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'shippable',
                      type: 'checkbox',
                      defaultValue: false,
                      label: {
                        en: 'Shippable Service (Requires Physical Delivery)',
                        ar: 'خدمة تتطلب شحناً (توصيلاً فعلياً)',
                      },
                      admin: {
                        width: '50%',
                        description: {
                          en: 'Enable only if booking this service requires physical goods to be delivered to the client.',
                          ar: 'فعّل هذا الخيار فقط إذا كان حجز هذه الخدمة يتطلب توصيل بضائع مادية إلى العميل.',
                        },
                      },
                    } as Field,
                    {
                      name: 'taxable',
                      type: 'checkbox',
                      defaultValue: true,
                      label: {
                        en: 'Taxable Service',
                        ar: 'خدمة خاضعة للضريبة',
                      },
                      admin: {
                        width: '50%',
                        condition: (_, siblingData) => siblingData?.paymentRequirement !== 'free',
                        description: {
                          en: 'Apply store tax rules to this service at checkout.',
                          ar: 'تطبيق قواعد الضرائب الخاصة بالمتجر على هذه الخدمة عند الدفع.',
                        },
                      },
                    } as Field,
                  ],
                },
                ...currencyPricingFields({
                  hasCompareAtPrice: true,
                  wrapInCollapsible: false,
                  adminCondition: (_: any, siblingData: any) =>
                    siblingData?.paymentRequirement !== 'free',
                }),
              ],
            },

            // ── Tab 4: Staff & Resource Pools ───────────────────────────────
            {
              label: { en: 'Staff & Resource Allocation', ar: 'المتخصصون والموارد المطلوبة' },
              fields: [
                {
                  name: 'resources',
                  type: 'join',
                  collection: 'resources' as any,
                  on: 'services',
                  defaultLimit: 100,
                  label: {
                    en: 'Qualified Practitioners & Staff (Who can perform this)',
                    ar: 'المتخصصون المؤهلون لتقديم هذه الخدمة',
                  },
                  admin: {
                    allowCreate: false,
                    defaultColumns: ['name', 'title', 'location', 'active'],
                    description: {
                      en: 'List of specialists or rooms assigned to perform this service. To add or remove a specialist, open their Resource document and edit their Services field.',
                      ar: 'قائمة بالمتخصصين أو الغرف المؤهلة لتقديم هذه الخدمة. لإضافة أو إزالة متخصص، افتح ملف المورد الخاص به وحدد هذه الخدمة.',
                    },
                  },
                } as Field,
                {
                  name: 'requiredResources',
                  type: 'relationship',
                  relationTo: 'resources' as any,
                  hasMany: true,
                  label: {
                    en: 'Mandatory Locked Equipment & Rooms (Required Resource Pools)',
                    ar: 'المعدات أو الغرف الإلزامية المحجوزة تلقائياً',
                  },
                  admin: {
                    description: {
                      en: 'Mandatory resource pools (e.g. Ultrasound Machine, Room 102) locked simultaneously whenever this service is booked. Bookings are automatically blocked if any required pool is occupied.',
                      ar: 'الموارد أو الأجهزة الإلزامية التي تُحجز وتُقفل تلقائياً بالتزامن مع حجز هذه الخدمة. يتم منع الحجز تلقائياً إذا كان أحد هذه الموارد مشغولاً.',
                    },
                  },
                } as Field,
              ],
            },
          ],
        } as Field,

        {
          name: 'slug',
          type: 'text',
          unique: true,
          index: true,
          label: { en: 'URL Slug', ar: 'الرابط (Slug)' },
          admin: {
            position: 'sidebar',
            description: {
              en: 'Auto-generated from service name. Used in URLs like /services/your-slug',
              ar: 'يتم توليده تلقائياً من اسم الخدمة. يستخدم في الروابط مثل /services/your-slug',
            },
          },
          hooks: {
            beforeValidate: [
              ({ data, value, siblingData }) => {
                // If slug is already set and non-empty, keep it
                if (value && typeof value === 'string' && value.trim()) {
                  return value.trim()
                }
                // Auto-generate from name
                const name = siblingData?.name || data?.name
                if (typeof name === 'string' && name.trim()) {
                  return name
                    .toLowerCase()
                    .trim()
                    .replace(/['"]/g, '')
                    .replace(/[^\p{L}\p{N}]+/gu, '-')
                    .replace(/^-+|-+$/g, '')
                }
                return value
              },
            ],
          },
        } as Field,

        {
          name: 'active',
          type: 'checkbox',
          defaultValue: true,
          label: { en: 'Service Active (Available for Booking)', ar: 'الخدمة نشطة ومتاحة للحجز' },
          admin: {
            position: 'sidebar',
          },
        } as Field,
      ],
    },

    resources: {
      access: {
        read: anyone,
        create: adminOrEditor,
        update: adminOrEditor,
        delete: adminOrEditor,
      },
      admin: {
        useAsTitle: 'name',
        group: ADMIN_GROUP,
        defaultColumns: [
          'name',
          'avatar',
          'resourceType',
          'title',
          'location',
          'active',
          'updatedAt',
        ],
      },
      hooks: {
        afterChange: [
          // Auto-provision a default weekly working schedule when creating a new Resource
          async ({ doc, operation, req }) => {
            if (operation === 'create' && doc?.id) {
              try {
                const existing = await req.payload.find({
                  collection: 'schedules' as any,
                  where: { resource: { equals: doc.id } },
                  limit: 1,
                  overrideAccess: true,
                })

                if (existing.docs.length === 0) {
                  await req.payload.create({
                    collection: 'schedules' as any,
                    data: {
                      name: `${doc.name || 'Resource'} — Standard Working Schedule`,
                      resource: doc.id,
                      scheduleType: 'recurring',
                      active: true,
                      recurringSlots: [
                        { day: 'mon', startTime: '09:00', endTime: '17:00' },
                        { day: 'tue', startTime: '09:00', endTime: '17:00' },
                        { day: 'wed', startTime: '09:00', endTime: '17:00' },
                        { day: 'thu', startTime: '09:00', endTime: '17:00' },
                        { day: 'fri', startTime: '09:00', endTime: '17:00' },
                        { day: 'sat', startTime: '10:00', endTime: '14:00' },
                      ],
                    },
                    overrideAccess: true,
                  })
                  req.payload.logger.info({
                    msg: `Auto-provisioned default schedule for new resource: ${doc.name} (${doc.id})`,
                  })
                }
              } catch (err) {
                req.payload.logger.error({
                  msg: 'Auto-provisioning schedule for new resource failed',
                  err,
                })
              }
            }
          },
        ],
      },
      fields: () => [
        {
          type: 'tabs',
          tabs: [
            // ── Tab 1: Profile & Identity ───────────────────────────────────
            {
              label: { en: 'Profile & Details', ar: 'الملف والبيانات' },
              fields: [
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'name',
                      type: 'text',
                      localized: true,
                      label: {
                        en: 'Resource / Specialist Name',
                        ar: 'اسم المتخصص / المورد / القاعة',
                      },
                      required: true,
                      maxLength: 200,
                      admin: {
                        width: '65%',
                        placeholder: 'e.g. Dr. Sarah Jenkins, Treatment Suite A, VIP Chair 1',
                      },
                    } as Field,
                    {
                      name: 'resourceType',
                      type: 'select',
                      defaultValue: 'staff',
                      label: { en: 'Resource Type', ar: 'نوع المورد' },
                      options: [
                        { label: { en: 'Staff / Specialist', ar: 'موظف / متخصص' }, value: 'staff' },
                        {
                          label: { en: 'Doctor / Physician', ar: 'طبيب / أخصائي' },
                          value: 'doctor',
                        },
                        { label: { en: 'Stylist / Barber', ar: 'مصفف / حلاق' }, value: 'stylist' },
                        {
                          label: { en: 'Therapist', ar: 'معالج / أخصائي مساج' },
                          value: 'therapist',
                        },
                        { label: { en: 'Coach / Instructor', ar: 'مدرب / معلم' }, value: 'coach' },
                        { label: { en: 'Room / Clinic Suite', ar: 'غرفة / عيادة' }, value: 'room' },
                        { label: { en: 'Hotel Suite / Villa', ar: 'جناح / فيلا' }, value: 'suite' },
                        {
                          label: { en: 'Dining Table / Booth', ar: 'طاولة / جلسة' },
                          value: 'table',
                        },
                        {
                          label: { en: 'Salon Chair / Station', ar: 'كرسي صالون / محطة' },
                          value: 'chair',
                        },
                        {
                          label: { en: 'Equipment / Device', ar: 'جهاز / معدة طبية' },
                          value: 'equipment',
                        },
                        { label: { en: 'Vehicle', ar: 'مركبة / سيارة' }, value: 'vehicle' },
                        {
                          label: { en: 'Venue / Hall', ar: 'قاعة / مساحة مناسبات' },
                          value: 'venue',
                        },
                        { label: { en: 'Other', ar: 'أخرى' }, value: 'other' },
                      ],
                      admin: { width: '35%' },
                    } as Field,
                  ],
                },
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'title',
                      type: 'text',
                      localized: true,
                      label: {
                        en: 'Professional Title / Specialization',
                        ar: 'المسمى الوظيفي / التخصص',
                      },
                      admin: {
                        width: '50%',
                        placeholder: 'e.g. Lead Cardiologist, Master Stylist, VIP Ocean Suite',
                      },
                    } as Field,
                    {
                      name: 'location',
                      type: 'text',
                      localized: true,
                      label: { en: 'Location / Room / Branch', ar: 'الموقع / الغرفة / الفرع' },
                      admin: {
                        width: '50%',
                        placeholder: 'e.g. Suite 301, Main Building, Downtown Branch',
                      },
                    } as Field,
                  ],
                },
                {
                  name: 'avatar',
                  type: 'upload',
                  relationTo: 'service-media' as any,
                  label: { en: 'Photo / Profile Avatar', ar: 'صورة المتخصص / المورد' },
                } as Field,
                {
                  name: 'description',
                  type: 'textarea',
                  localized: true,
                  label: {
                    en: 'Biography / Facilities Description',
                    ar: 'نبذة عن الخبرات والمرافق',
                  },
                } as Field,
              ],
            },

            // ── Tab 2: Services & Capacity ──────────────────────────────────
            {
              label: { en: 'Services & Capacity', ar: 'الخدمات المقدمة والطاقة الاستيعابية' },
              fields: [
                {
                  name: 'services',
                  type: 'relationship',
                  relationTo: 'services' as any,
                  hasMany: true,
                  label: {
                    en: 'Assigned Services (What this resource can deliver)',
                    ar: 'الخدمات المسندة (التي يستطيع هذا المورد تقديمها)',
                  },
                  admin: {
                    description: {
                      en: 'Select the services this specialist or room is qualified to provide. Customers will only be able to book these services with this resource.',
                      ar: 'اختر الخدمات التي يستطيع هذا المتخصص أو الغرفة تقديمها. سيتمكن العملاء فقط من حجز هذه الخدمات مع هذا المورد.',
                    },
                  },
                } as Field,
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'quantity',
                      type: 'number',
                      defaultValue: 1,
                      min: 1,
                      required: true,
                      label: { en: 'Concurrent Capacity / Units', ar: 'العدد / السعة المتزامنة' },
                      admin: {
                        width: '50%',
                        description: {
                          en: 'Set to 1 for individual practitioners/rooms, or >1 for shared equipment and group class seats',
                          ar: '1 للأفراد والغرف الخاصة، أو أكثر للأجهزة المشتركة ومقاعد الفعاليات',
                        },
                      },
                    } as Field,
                    {
                      name: 'capacityMode',
                      type: 'select',
                      defaultValue: 'per-reservation',
                      label: { en: 'Capacity Tracking Mode', ar: 'طريقة احتساب السعة' },
                      admin: {
                        width: '50%',
                        condition: (data) => (data?.quantity ?? 1) > 1,
                      },
                      options: [
                        {
                          label: {
                            en: 'Per Reservation (1 Unit per Booking)',
                            ar: 'حسب الحجز (وحدة واحدة لكل حجز)',
                          },
                          value: 'per-reservation',
                        },
                        {
                          label: {
                            en: 'Per Guest (1 Unit per Guest Count)',
                            ar: 'حسب عدد الضيوف في الحجز',
                          },
                          value: 'per-guest',
                        },
                      ],
                    } as Field,
                  ],
                },
              ],
            },

            // ── Tab 3: Working Schedule ─────────────────────────────────────
            {
              label: { en: 'Schedule & Working Hours', ar: 'ساعات العمل والجدول التشغيلي' },
              fields: [
                {
                  name: 'scheduleQuickLink',
                  type: 'ui',
                  admin: {
                    components: {
                      Field:
                        '@bunyaan/asaas/admin/ResourceScheduleLinkField#ResourceScheduleLinkField',
                    },
                  },
                } as Field,
              ],
            },
          ],
        } as Field,

        {
          name: 'active',
          type: 'checkbox',
          defaultValue: true,
          label: { en: 'Resource Active (Accepting Bookings)', ar: 'المورد نشط ويستقبل الحجوزات' },
          admin: {
            position: 'sidebar',
          },
        } as Field,
      ],
    },

    schedules: {
      access: {
        read: anyone,
        create: adminOrEditor,
        update: adminOrEditor,
        delete: adminOrEditor,
      },
      admin: {
        useAsTitle: 'name',
        group: ADMIN_GROUP,
        defaultColumns: ['name', 'resource', 'scheduleType', 'active', 'updatedAt'],
      },
      hooks: {
        afterChange: [invalidateCacheOnScheduleChange],
        afterDelete: [invalidateCacheOnScheduleChange as unknown as CollectionAfterDeleteHook],
      },
      fields: () => [
        {
          type: 'tabs',
          tabs: [
            // ── Tab 1: Operating Shifts & Working Hours ─────────────────────
            {
              label: { en: 'Operating Hours & Shifts', ar: 'ساعات العمل والمناوبات' },
              fields: [
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'name',
                      type: 'text',
                      required: true,
                      label: { en: 'Schedule Title', ar: 'اسم الجدول' },
                      admin: {
                        width: '50%',
                        placeholder: 'e.g. Dr. Sarah — Standard Clinic Schedule, Summer Hours',
                      },
                    } as Field,
                    {
                      name: 'resource',
                      type: 'relationship',
                      relationTo: 'resources' as any,
                      required: true,
                      label: {
                        en: 'Assigned Resource / Specialist',
                        ar: 'المورد / المتخصص المرتبط',
                      },
                      admin: {
                        width: '50%',
                        description: {
                          en: 'Select the practitioner, doctor, or room this schedule governs',
                          ar: 'اختر المورد أو الطبيب الذي ينطبق عليه هذا الجدول',
                        },
                      },
                    } as Field,
                  ],
                },
                {
                  name: 'scheduleType',
                  type: 'select',
                  defaultValue: 'recurring',
                  label: { en: 'Schedule Operating Mode', ar: 'نوع الجدول التشغيلي' },
                  options: [
                    {
                      label: {
                        en: 'Weekly Recurring Pattern (Standard Working Hours)',
                        ar: 'نمط أسبوعي متكرر (ساعات عمل قياسية)',
                      },
                      value: 'recurring',
                    },
                    {
                      label: {
                        en: 'Manual Specific Dates (Custom Shifts)',
                        ar: 'تواريخ ومناوبات محددة يدوياً',
                      },
                      value: 'manual',
                    },
                  ],
                } as Field,
                {
                  name: 'recurringSlots',
                  type: 'array',
                  label: { en: 'Weekly Operating Slots', ar: 'أوقات العمل الأسبوعية' },
                  admin: {
                    condition: (_, siblingData) => siblingData?.scheduleType !== 'manual',
                    components: {
                      Field: '@bunyaan/asaas/admin/WeeklyScheduleEditor#WeeklyScheduleEditor',
                    },
                  },
                  fields: [
                    {
                      name: 'day',
                      type: 'select',
                      options: [
                        { label: 'Monday', value: 'mon' },
                        { label: 'Tuesday', value: 'tue' },
                        { label: 'Wednesday', value: 'wed' },
                        { label: 'Thursday', value: 'thu' },
                        { label: 'Friday', value: 'fri' },
                        { label: 'Saturday', value: 'sat' },
                        { label: 'Sunday', value: 'sun' },
                      ],
                      required: true,
                    },
                    { name: 'startTime', type: 'text', required: true },
                    { name: 'endTime', type: 'text', required: true },
                  ],
                } as Field,
                {
                  name: 'manualSlots',
                  type: 'array',
                  label: { en: 'One-off Shift Dates', ar: 'مناوبات في أيام محددة' },
                  admin: {
                    condition: (_, siblingData) => siblingData?.scheduleType === 'manual',
                    description: {
                      en: 'Add specific calendar dates when this resource is open for bookings',
                      ar: 'حدد تواريخ وساعات العمل في أيام معينة خارج النمط الأسبوعي',
                    },
                  },
                  fields: [
                    {
                      type: 'row',
                      fields: [
                        {
                          name: 'date',
                          type: 'date',
                          required: true,
                          admin: {
                            width: '34%',
                            date: { pickerAppearance: 'dayOnly' },
                          },
                          label: { en: 'Date', ar: 'التاريخ' },
                        } as Field,
                        {
                          name: 'startTime',
                          type: 'text',
                          required: true,
                          admin: { width: '33%', placeholder: '09:00' },
                          label: { en: 'Start Time (HH:mm)', ar: 'وقت البدء' },
                        } as Field,
                        {
                          name: 'endTime',
                          type: 'text',
                          required: true,
                          admin: { width: '33%', placeholder: '17:00' },
                          label: { en: 'End Time (HH:mm)', ar: 'وقت الانتهاء' },
                          validate: (value: any, { siblingData }: any) => {
                            if (
                              value &&
                              siblingData?.startTime &&
                              String(value) <= String(siblingData.startTime)
                            ) {
                              return 'End time must be after start time'
                            }
                            return true
                          },
                        } as Field,
                      ],
                    },
                  ],
                } as Field,
              ],
            },

            // ── Tab 2: Time-Off & Exceptions ────────────────────────────────
            {
              label: {
                en: 'Time-Off & Vacations (Exceptions)',
                ar: 'الإجازات والعطلات والاستثناءات',
              },
              fields: [
                {
                  name: 'exceptions',
                  type: 'array',
                  label: { en: 'Leave & Closure Periods', ar: 'فترات الإجازات والتوقف' },
                  admin: {
                    description: {
                      en: 'Dates when this resource is unavailable due to vacation, holiday, sick leave, or maintenance',
                      ar: 'الأيام التي يكون فيها المورد غير متاح بسبب إجازة، عطلة رسمية، أو صيانة',
                    },
                  },
                  fields: [
                    {
                      type: 'row',
                      fields: [
                        {
                          name: 'date',
                          type: 'date',
                          required: true,
                          admin: { width: '30%', date: { pickerAppearance: 'dayOnly' } },
                          label: { en: 'Start Date', ar: 'تاريخ البداية' },
                        } as Field,
                        {
                          name: 'endDate',
                          type: 'date',
                          admin: { width: '30%', date: { pickerAppearance: 'dayOnly' } },
                          label: {
                            en: 'End Date (Optional Range)',
                            ar: 'تاريخ النهاية (اختياري للنطاق)',
                          },
                        } as Field,
                        {
                          name: 'type',
                          type: 'select',
                          defaultValue: 'vacation',
                          admin: { width: '40%' },
                          label: { en: 'Leave / Exception Type', ar: 'نوع الإجازة / التوقف' },
                          options: [
                            {
                              label: { en: 'Annual Vacation', ar: 'إجازة سنوية' },
                              value: 'vacation',
                            },
                            { label: { en: 'Sick Leave', ar: 'إجازة مرضية' }, value: 'sick' },
                            { label: { en: 'Public Holiday', ar: 'عطلة رسمية' }, value: 'holiday' },
                            {
                              label: { en: 'Training / Conference', ar: 'تدريب / مؤتمر' },
                              value: 'training',
                            },
                            {
                              label: { en: 'Maintenance & Sanitization', ar: 'صيانة وتعقيم' },
                              value: 'maintenance',
                            },
                            {
                              label: { en: 'Facility Closure', ar: 'إغلاق المنشأة' },
                              value: 'closure',
                            },
                            {
                              label: { en: 'Personal / Other', ar: 'أخرى / ظرف خاص' },
                              value: 'other',
                            },
                          ],
                        } as Field,
                      ],
                    },
                    {
                      name: 'reason',
                      type: 'text',
                      label: { en: 'Reason / Internal Note', ar: 'السبب / ملاحظة داخلية' },
                      admin: { placeholder: 'e.g. Summer holiday, clinic renovation' },
                    } as Field,
                  ],
                } as Field,
              ],
            },
          ],
        } as Field,

        {
          name: 'active',
          type: 'checkbox',
          defaultValue: true,
          label: { en: 'Schedule Active', ar: 'الجدول نشط ومفعل' },
          admin: { position: 'sidebar' },
        } as Field,
      ],
    },

    reservations: {
      access: {
        read: ({ req }) => {
          if (!req.user) return false
          if (getRoleChecks().isAdmin(req.user) || getRoleChecks().isEditor(req.user)) return true
          return {
            customer: {
              equals: req.user.id,
            },
          }
        },
        create: anyone,
        update: adminOrEditor,
        delete: adminOrEditor,
      },
      admin: {
        useAsTitle: 'bookingReference',
        group: ADMIN_GROUP,
        listSearchableFields: ['bookingReference', 'status', 'transactionReference'],
        defaultColumns: [
          'bookingReference',
          'service',
          'resource',
          'guest',
          'startTime',
          'endTime',
          'paymentStatus',
          'status',
          'order',
        ],
        components: {
          views: {
            list: {
              Component: '@bunyaan/asaas/admin/BookingsCalendarView',
            },
          },
        },
      },
      hooks: {
        afterChange: [invalidateCacheOnReservationChange],
        afterDelete: [invalidateCacheOnReservationChange as unknown as CollectionAfterDeleteHook],
      },
      fields: ({ defaultFields }: { defaultFields: Field[] }) => [
        ...defaultFields,
        {
          name: 'bookingReference',
          type: 'text',
          index: true,
          label: { en: 'Booking Reference', ar: 'رقم مرجع الحجز' },
          admin: {
            position: 'sidebar',
            readOnly: true,
          },
        } as Field,
        {
          name: 'order',
          type: 'relationship',
          relationTo: 'orders',
          label: { en: 'Related Order / Invoice', ar: 'الطلب / الفاتورة المرتبطة' },
          admin: {
            position: 'sidebar',
          },
        } as Field,
        {
          name: 'paymentStatus',
          type: 'select',
          defaultValue: 'unpaid',
          label: { en: 'Payment Status', ar: 'حالة الدفع' },
          options: [
            {
              label: { en: 'Free (No Charge)', ar: 'مجاني (بدون رسوم)' },
              value: 'free',
            },
            {
              label: { en: 'Unpaid / Pay on Arrival', ar: 'غير مدفوع / الدفع عند الحضور' },
              value: 'unpaid',
            },
            { label: { en: 'Deposit Paid', ar: 'تم دفع العربون' }, value: 'deposit_paid' },
            { label: { en: 'Fully Paid', ar: 'مدفوع بالكامل' }, value: 'fully_paid' },
            { label: { en: 'Refunded', ar: 'تم استرداد المبلغ' }, value: 'refunded' },
          ],
        } as Field,
        {
          name: 'currency',
          type: 'text',
          defaultValue: 'USD',
          label: { en: 'Currency', ar: 'العملة' },
          admin: {
            position: 'sidebar',
          },
        } as Field,
        {
          name: 'amountPaid',
          type: 'number',
          label: { en: 'Amount Paid', ar: 'المبلغ المدفوع' },
          admin: {
            step: 0.01,
          },
        } as Field,
        {
          name: 'remainingBalance',
          type: 'number',
          label: {
            en: 'Remaining Balance (Due on Arrival)',
            ar: 'المبلغ المتبقي (يُسدد عند الحضور)',
          },
          admin: {
            step: 0.01,
          },
        } as Field,
        {
          name: 'transactionReference',
          type: 'text',
          label: { en: 'Payment Transaction ID', ar: 'رقم العملية المالية' },
        } as Field,
        {
          name: 'customerNotes',
          type: 'textarea',
          label: { en: 'Customer Notes & Requests', ar: 'ملاحظات وطلبات العميل' },
        } as Field,
        {
          name: 'internalAdminNotes',
          type: 'textarea',
          label: { en: 'Internal Staff Notes', ar: 'ملاحظات داخلية للموظفين' },
        } as Field,
      ],
    },
  },

  // ── Lifecycle Hooks ──────────────────────────────────────────────────────
  hooks: {
    afterBookingCreate: [
      async ({ doc, req }) => {
        try {
          const { recordBookingGamification } =
            await import('./services/bookingGamification.service')
          await recordBookingGamification({
            doc: doc as any,
            payload: req.payload,
            fallbackUserId: (req as any)?.user?.id ?? null,
          })
        } catch (err) {
          req.payload.logger.warn({ msg: 'Booking gamification tracking failed', err })
        }

        if ((req as any)?.context?.skipBookingNotification) return
        try {
          await sendBookingConfirmationNotification({ doc: doc as any, req: req as any })
        } catch (err) {
          req.payload.logger.error({ msg: 'Booking confirmation notification failed', err })
        }
      },
    ],

    afterBookingCancel: [
      async ({ doc, req }) => {
        if ((req as any)?.context?.skipBookingNotification) return
        try {
          await sendBookingCancellationNotification({ doc: doc as any, req: req as any })
        } catch (err) {
          req.payload.logger.error({ msg: 'Booking cancellation notification failed', err })
        }
      },
    ],

    afterStatusChange: [
      async ({ doc, previousStatus, req }) => {
        req.payload.logger.info({
          msg: 'reserve_status_change',
          reservationId: doc.id,
          previousStatus,
          newStatus: doc.status,
        })
      },
    ],
  },
}

export type ReservePluginOptions = NonNullable<Parameters<typeof payloadReserve>[0]>
export type ReservePluginConfig =
  | Partial<ReservePluginOptions>
  | ((defaults: ReservePluginOptions) => ReservePluginOptions)

/**
 * Factory to create payload-reserve plugin instance with customized options.
 */
function applyServicesForceSelect(nextConfig: Config): Config {
  if (Array.isArray(nextConfig.collections)) {
    nextConfig.collections = nextConfig.collections.map((col) => {
      // ── reservation-holds: append cache-invalidation hooks ──────────────
      if (col.slug === 'reservation-holds') {
        return {
          ...col,
          hooks: {
            ...(col.hooks || {}),
            afterChange: [...((col.hooks as any)?.afterChange || []), invalidateCacheOnHoldChange],
            afterDelete: [
              ...((col.hooks as any)?.afterDelete || []),
              invalidateCacheOnHoldChange as unknown as CollectionAfterDeleteHook,
            ],
          },
        }
      }

      if (col.slug !== 'services') return col
      return {
        ...col,
        admin: {
          ...(col.admin || {}),
          preview: (data: any, { req }: any) =>
            generatePreviewPath({
              slug: (data?.slug || data?.id) as string,
              collection: 'services',
              req,
            }),
        },
        forceSelect: {
          ...(col.forceSelect || {}),
          price: true,
          currency: true,
          paymentRequirement: true,
          depositType: true,
          depositAmount: true,
          shippable: true,
          requiresShipping: true,
          taxable: true,
          pageTemplate: true,
          ...buildCurrencyTriadForceSelect({ hasCompareAtPrice: true }),
        },
        hooks: {
          ...(col.hooks || {}),
          beforeValidate: [
            ...((col.hooks as any)?.beforeValidate || []),
            ({ data }: { data?: Record<string, any> }) => {
              if (data && data.paymentRequirement === 'none') {
                return {
                  ...data,
                  paymentRequirement: normalizeServicePaymentMode(data),
                }
              }
              return data
            },
          ],
          afterRead: [
            ({ doc }: { doc?: Record<string, any> }) => {
              if (doc && doc.paymentRequirement === 'none') {
                doc.paymentRequirement = normalizeServicePaymentMode(doc)
              }
              return doc
            },
            ...((col.hooks as any)?.afterRead || []),
            populatePricing,
          ],
          afterChange: [...((col.hooks as any)?.afterChange || []), invalidateCacheOnServiceChange],
        },
        fields: [
          ...(col.fields || []),
          {
            name: 'pricing',
            type: 'json',
            admin: {
              hidden: true,
              readOnly: true,
            },
          },
          {
            name: 'pageTemplate',
            type: 'relationship',
            relationTo: 'page-templates' as any,
            label: {
              en: 'Page Template',
              ar: 'قالب الصفحة',
            },
            admin: {
              position: 'sidebar',
              description: {
                en: 'Select a custom page template for this service. If left blank, the default service template will be used.',
                ar: 'اختر قالب صفحة مخصص لهذه الخدمة. في حال تركه فارغاً، سيتم استخدام القالب الافتراضي للخدمات تلقائياً.',
              },
            },
            filterOptions: {
              collectionSlug: {
                in: ['services', 'Services'],
              },
            },
          },
        ],
      }
    })
  }
  return nextConfig
}

export const createReservePlugin = (options?: ReservePluginConfig): Plugin => {
  let resolvedOptions: ReservePluginOptions = defaultReservePluginOptions
  if (typeof options === 'function') {
    resolvedOptions = options(defaultReservePluginOptions)
  } else if (typeof options === 'object' && options !== null) {
    resolvedOptions = deepMerge(defaultReservePluginOptions, options)
  }
  const basePlugin = payloadReserve(resolvedOptions)
  return (incomingConfig: Config): Config => applyServicesForceSelect(basePlugin(incomingConfig))
}

/**
 * Polymorphic reservePlugin.
 * Can be called as a factory with options: `reservePlugin(options)`
 * or directly with a Payload config: `reservePlugin(config)`
 */
export const reservePlugin: {
  (options?: ReservePluginConfig): Plugin
  (incomingConfig: Config): Promise<Config> | Config
} = ((arg?: any) => {
  if (arg && (arg.collections || arg.admin || arg.db || arg.serverURL)) {
    return createReservePlugin()(arg)
  }
  return createReservePlugin(arg)
}) as any

export default reservePlugin
