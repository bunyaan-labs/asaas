← [Back to Documentation](../README.md)

---

# Part 12: Custom Checkout UI Block

Let's create a branded checkout block using Asaas-specific features for a professional payment experience.

## Asaas Features We'll Use

This checkout block demonstrates advanced Asaas patterns:
- **Asaas Fields**: `editableImageField`, `buttonField`, `iconField`, `commonBlockFields`
- **Theme Integration**: Semantic tokens that adapt to light/dark mode
- **Locale Support**: RTL handling, `t()` translation function, locale-aware formatting
- **Frontend Editor**: Inline editing with `EditableText`, `EditableImage`
- **SDK Hooks**: `useLocale()`, `useTheme()`, `useAuth()`, `useFrontendEdit()`
- **UI Components**: `AsaasButton`, `AsaasIcon`, `MediaRenderer`
- **Payment Integration**: Asaas `PaymentElement` component

## Plan the Block

The `ClinicCheckout` block will:
- Display booking summary with theme-aware styling
- Show trust badges with configurable icons
- Collect customer information
- Integrate with Stripe payment via Asaas
- Support inline editing and all languages

## Create Block Schema with Asaas Fields

Create `src/blocks/ClinicCheckout/config.ts`:

```typescript
import { Block } from 'payload'
import {
  editableImageField,
  buttonField,
  iconField,
} from '@bunyaan/asaas/fields'
import { commonBlockFields } from '@bunyaan/asaas/sdk/schema'

export const ClinicCheckoutBlock: Block = {
  slug: 'clinic-checkout',
  labels: {
    singular: { en: 'Clinic Checkout', ar: 'دفع العيادة' },
    plural: { en: 'Clinic Checkouts', ar: 'صفحات دفع العيادة' },
  },
  interfaceName: 'ClinicCheckoutBlockProps',
  admin: {
    group: 'Reservations',
  },
  fields: [
    // Asaas: commonBlockFields.sectionHeader() provides localized heading/subtitle
    ...commonBlockFields.sectionHeader({
      headingName: 'heading',
      subtitleName: 'subheading',
    }),

    // Asaas: editableImageField for a trust/security badge image
    editableImageField({
      name: 'securityBadge',
      label: { en: 'Security Badge Image', ar: 'صورة شارة الأمان' },
      relationTo: 'page-media',
      admin: {
        description: 'Optional security certification badge (e.g., SSL, PCI)',
      },
    }),

    // Trust badges array with iconField
    {
      name: 'showTrustBadges',
      type: 'checkbox',
      label: { en: 'Show trust badges', ar: 'إظهار شارات الثقة' },
      defaultValue: true,
    },
    {
      name: 'trustBadges',
      type: 'array',
      label: { en: 'Trust Badges', ar: 'شارات الثقة' },
      admin: {
        condition: (data) => data.showTrustBadges,
      },
      fields: [
        // Asaas: iconField for Lucide icon selection
        iconField({
          name: 'icon',
          label: { en: 'Icon', ar: 'الأيقونة' },
        }),
        {
          name: 'text',
          type: 'text',
          localized: true,
          label: { en: 'Badge Text', ar: 'نص الشارة' },
        },
      ],
      defaultValue: [
        { icon: { name: 'lock' }, text: 'Secure Payment' },
        { icon: { name: 'shield' }, text: 'Data Protected' },
        { icon: { name: 'check-circle' }, text: 'Instant Confirmation' },
      ],
    },

    // Additional form options
    {
      name: 'collectInsuranceInfo',
      type: 'checkbox',
      label: { en: 'Collect insurance information', ar: 'جمع معلومات التأمين' },
      defaultValue: false,
    },
    {
      name: 'collectReferralSource',
      type: 'checkbox',
      label: { en: 'Ask how they heard about us', ar: 'اسأل كيف سمعوا عنا' },
      defaultValue: true,
    },
    {
      name: 'referralOptions',
      type: 'array',
      label: { en: 'Referral Source Options', ar: 'خيارات مصدر الإحالة' },
      admin: {
        condition: (data) => data.collectReferralSource,
      },
      fields: [
        {
          name: 'value',
          type: 'text',
        },
        {
          name: 'label',
          type: 'text',
          localized: true,
        },
        // Asaas: iconField for each referral option
        iconField({
          name: 'icon',
          label: { en: 'Icon', ar: 'الأيقونة' },
        }),
      ],
      defaultValue: [
        { value: 'google', label: 'Google Search', icon: { name: 'search' } },
        { value: 'social', label: 'Social Media', icon: { name: 'share-2' } },
        { value: 'friend', label: 'Friend or Family', icon: { name: 'users' } },
        { value: 'other', label: 'Other', icon: { name: 'more-horizontal' } },
      ],
    },

    // Asaas: buttonField for submit button customization
    buttonField({
      name: 'submitButton',
      label: { en: 'Submit Button', ar: 'زر الإرسال' },
      overrides: {
        admin: {
          description: 'Customize the payment button appearance',
        },
      },
    }),

    // Cancellation policy text
    {
      name: 'cancellationPolicy',
      type: 'textarea',
      label: { en: 'Cancellation Policy', ar: 'سياسة الإلغاء' },
      localized: true,
      defaultValue: 'Free cancellation up to 24 hours before your appointment.',
    },

    // Layout options
    {
      name: 'paddingTop',
      type: 'select',
      label: { en: 'Padding Top', ar: 'الحشو العلوي' },
      defaultValue: 'md',
      options: [
        { label: 'None', value: 'none' },
        { label: 'Small', value: 'sm' },
        { label: 'Medium', value: 'md' },
        { label: 'Large', value: 'lg' },
      ],
    },
    {
      name: 'paddingBottom',
      type: 'select',
      label: { en: 'Padding Bottom', ar: 'الحشو السفلي' },
      defaultValue: 'md',
      options: [
        { label: 'None', value: 'none' },
        { label: 'Small', value: 'sm' },
        { label: 'Medium', value: 'md' },
        { label: 'Large', value: 'lg' },
      ],
    },
    commonBlockFields.alternateBgColor(),
  ],
}
```

## Create the Checkout Component with Asaas Features

Create `src/blocks/ClinicCheckout/Component.tsx`:

```tsx
'use client'

import React, { useState } from 'react'
import { cn } from '@bunyaan/asaas/utils'
import {
  AsaasButton,
  AsaasIcon,
  MediaRenderer,
} from '@bunyaan/asaas/ui'
import { useLocale, useTheme, useCurrency, useAuth } from '@bunyaan/asaas/providers'
import { useAsaas } from '@bunyaan/asaas/sdk'
import { useCheckout, useBookingContext } from '@bunyaan/asaas/sdk'
import { PaymentElement } from '@bunyaan/asaas/payments'
import {
  EditableText,
  EditableImage,
  useFrontendEdit,
} from '@bunyaan/asaas/frontend-editor'
import { resolveButtonFieldProps } from '@bunyaan/asaas/utils'

interface TrustBadge {
  icon?: { name: string }
  text: string
}

interface ReferralOption {
  value: string
  label: string
  icon?: { name: string }
}

interface Props {
  id: string
  heading?: string
  subheading?: string
  securityBadge?: any
  showTrustBadges?: boolean
  trustBadges?: TrustBadge[]
  collectInsuranceInfo?: boolean
  collectReferralSource?: boolean
  referralOptions?: ReferralOption[]
  submitButton?: any
  cancellationPolicy?: string
  alternateBgColor?: boolean
  paddingTop?: 'none' | 'sm' | 'md' | 'lg'
  paddingBottom?: 'none' | 'sm' | 'md' | 'lg'
}

const paddingMap = {
  none: 'py-0',
  sm: 'py-8',
  md: 'py-16',
  lg: 'py-24',
}

export function ClinicCheckout({
  id,
  heading,
  subheading,
  securityBadge,
  showTrustBadges = true,
  trustBadges = [],
  collectInsuranceInfo = false,
  collectReferralSource = true,
  referralOptions = [],
  submitButton,
  cancellationPolicy,
  alternateBgColor,
  paddingTop = 'md',
  paddingBottom = 'md',
}: Props) {
  // Asaas Hooks
  const { dir, t, locale } = useLocale()           // Locale, RTL & translations
  const { isDark, palette } = useTheme()           // Theme access
  const { formatPrice, currency } = useCurrency()  // Currency formatting
  const { user, isAuthenticated } = useAuth()      // User auth state
  const { urls } = useAsaas()                      // Site URLs
  const { isEditing, canEdit } = useFrontendEdit() // Frontend Editor state

  // Asaas: Get booking context if coming from booking flow
  const bookingContext = useBookingContext()

  // Asaas: Checkout state management
  const {
    customerInfo,
    setCustomerInfo,
    paymentMethod,
    processPayment,
    isProcessing,
    error,
  } = useCheckout()

  // Form state - prefill from authenticated user
  const [formData, setFormData] = useState({
    firstName: user?.firstName || '',
    lastName: user?.lastName || '',
    email: user?.email || '',
    phone: user?.phone || '',
    notes: '',
    insuranceProvider: '',
    insurancePolicyNumber: '',
    referralSource: '',
  })

  const [formErrors, setFormErrors] = useState<Record<string, string>>({})

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }))
    if (formErrors[field]) {
      setFormErrors(prev => ({ ...prev, [field]: '' }))
    }
  }

  const validateForm = () => {
    const errors: Record<string, string> = {}
    
    if (!formData.firstName.trim()) {
      errors.firstName = t('validation.required', 'This field is required')
    }
    if (!formData.lastName.trim()) {
      errors.lastName = t('validation.required', 'This field is required')
    }
    if (!formData.email.trim()) {
      errors.email = t('validation.required', 'This field is required')
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      errors.email = t('validation.invalidEmail', 'Invalid email address')
    }
    if (!formData.phone.trim()) {
      errors.phone = t('validation.required', 'This field is required')
    }

    setFormErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!validateForm()) return

    setCustomerInfo({
      firstName: formData.firstName,
      lastName: formData.lastName,
      email: formData.email,
      phone: formData.phone,
      metadata: {
        notes: formData.notes,
        insuranceProvider: formData.insuranceProvider,
        insurancePolicyNumber: formData.insurancePolicyNumber,
        referralSource: formData.referralSource,
      },
    })

    await processPayment()
  }

  // Calculate totals
  const bookingSummary = bookingContext?.selectedService
  const depositAmount = bookingSummary?.depositAmount || 0

  return (
    <section
      dir={dir} // Asaas: RTL support
      className={cn(
        // Asaas: Semantic tokens for theme support
        alternateBgColor ? 'bg-surface' : 'bg-background',
        paddingMap[paddingTop]?.replace('py-', 'pt-'),
        paddingMap[paddingBottom]?.replace('py-', 'pb-'),
      )}
    >
      <div className="container max-w-5xl">
        {/* Header with EditableText */}
        <div className="text-center mb-10">
          {heading && (
            <h1 className="text-3xl font-bold text-foreground mb-3">
              <EditableText value={heading} field="heading" blockId={id} />
            </h1>
          )}
          {subheading && (
            <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
              <EditableText value={subheading} field="subheading" blockId={id} />
            </p>
          )}
        </div>

        {/* Trust Badges with Asaas Icons */}
        {showTrustBadges && trustBadges.length > 0 && (
          <div className="flex flex-wrap justify-center gap-6 mb-10">
            {trustBadges.map((badge, index) => (
              <div 
                key={index} 
                className="flex items-center gap-2 text-sm text-muted-foreground"
              >
                {/* Asaas: AsaasIcon with dynamic name */}
                <AsaasIcon 
                  name={badge.icon?.name || 'check'} 
                  size={18} 
                  className="text-primary" 
                />
                <span>{badge.text}</span>
              </div>
            ))}
            {/* Security Badge Image */}
            {securityBadge && (
              <EditableImage
                image={securityBadge}
                field="securityBadge"
                blockId={id}
                className="h-8"
              >
                <MediaRenderer
                  media={securityBadge}
                  className="h-8 w-auto object-contain"
                />
              </EditableImage>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Form */}
          <div className="lg:col-span-2">
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Contact Information */}
              <FormSection
                icon="user"
                title={t('checkout.contactInfo', 'Contact Information')}
                isEditing={isEditing}
              >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    label={t('form.firstName', 'First Name')}
                    value={formData.firstName}
                    onChange={(v) => handleInputChange('firstName', v)}
                    error={formErrors.firstName}
                    required
                    dir={dir}
                  />
                  <FormField
                    label={t('form.lastName', 'Last Name')}
                    value={formData.lastName}
                    onChange={(v) => handleInputChange('lastName', v)}
                    error={formErrors.lastName}
                    required
                    dir={dir}
                  />
                  <FormField
                    label={t('form.email', 'Email')}
                    type="email"
                    value={formData.email}
                    onChange={(v) => handleInputChange('email', v)}
                    error={formErrors.email}
                    required
                    dir="ltr" // Email always LTR
                  />
                  <FormField
                    label={t('form.phone', 'Phone')}
                    type="tel"
                    value={formData.phone}
                    onChange={(v) => handleInputChange('phone', v)}
                    error={formErrors.phone}
                    required
                    dir="ltr" // Phone always LTR
                  />
                </div>

                <div className="mt-4">
                  <FormField
                    label={t('form.notes', 'Special Requests or Notes')}
                    value={formData.notes}
                    onChange={(v) => handleInputChange('notes', v)}
                    multiline
                    placeholder={t('form.notesPlaceholder', 'Any allergies, special requirements, or questions?')}
                    dir={dir}
                  />
                </div>
              </FormSection>

              {/* Insurance Information (optional) */}
              {collectInsuranceInfo && (
                <FormSection
                  icon="shield"
                  title={t('checkout.insurance', 'Insurance Information')}
                  subtitle={t('common.optional', 'Optional')}
                  isEditing={isEditing}
                >
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField
                      label={t('form.insuranceProvider', 'Insurance Provider')}
                      value={formData.insuranceProvider}
                      onChange={(v) => handleInputChange('insuranceProvider', v)}
                      placeholder={t('form.insurancePlaceholder', 'e.g., Bupa, Cigna')}
                      dir={dir}
                    />
                    <FormField
                      label={t('form.policyNumber', 'Policy Number')}
                      value={formData.insurancePolicyNumber}
                      onChange={(v) => handleInputChange('insurancePolicyNumber', v)}
                      dir="ltr" // Policy numbers LTR
                    />
                  </div>
                </FormSection>
              )}

              {/* Referral Source with Asaas Icons */}
              {collectReferralSource && referralOptions.length > 0 && (
                <FormSection
                  icon="help-circle"
                  title={t('checkout.howDidYouHear', 'How did you hear about us?')}
                  isEditing={isEditing}
                >
                  <div className="flex flex-wrap gap-2">
                    {referralOptions.map((option) => (
                      <AsaasButton
                        key={option.value}
                        type="button"
                        variant={formData.referralSource === option.value ? 'primary' : 'outline'}
                        size="sm"
                        onClick={() => handleInputChange('referralSource', option.value)}
                      >
                        {/* Asaas: AsaasIcon for each option */}
                        {option.icon?.name && (
                          <AsaasIcon name={option.icon.name} size={16} className="me-1" />
                        )}
                        {option.label}
                      </AsaasButton>
                    ))}
                  </div>
                </FormSection>
              )}

              {/* Payment - Asaas PaymentElement */}
              <FormSection
                icon="credit-card"
                title={t('checkout.payment', 'Payment')}
                isEditing={isEditing}
              >
                <PaymentElement
                  amount={depositAmount}
                  onReady={() => {}}
                  onError={(err) => console.error(err)}
                />
              </FormSection>

              {/* Error Message */}
              {error && (
                <div className={cn(
                  'rounded-lg p-4',
                  // Asaas: Semantic tokens for error state
                  'bg-destructive/10 border border-destructive/20 text-destructive'
                )}>
                  <div className="flex items-center gap-2">
                    <AsaasIcon name="alert-circle" size={18} />
                    {error}
                  </div>
                </div>
              )}

              {/* Submit Button - Using Asaas buttonField or fallback */}
              {submitButton?.label ? (
                <AsaasButton
                  {...resolveButtonFieldProps(submitButton)}
                  type="submit"
                  size="lg"
                  className="w-full"
                  disabled={isProcessing}
                >
                  {isProcessing ? (
                    <span className="flex items-center gap-2">
                      <AsaasIcon name="loader" className="animate-spin" size={18} />
                      {t('checkout.processing', 'Processing...')}
                    </span>
                  ) : (
                    submitButton.label
                  )}
                </AsaasButton>
              ) : (
                <AsaasButton
                  type="submit"
                  variant="primary"
                  size="lg"
                  className="w-full"
                  disabled={isProcessing}
                >
                  {isProcessing ? (
                    <span className="flex items-center gap-2">
                      <AsaasIcon name="loader" className="animate-spin" size={18} />
                      {t('checkout.processing', 'Processing...')}
                    </span>
                  ) : (
                    <span>
                      {t('checkout.payNow', 'Pay')} {formatPrice(depositAmount)}
                    </span>
                  )}
                </AsaasButton>
              )}
            </form>
          </div>

          {/* Order Summary Sidebar */}
          <div className="lg:col-span-1">
            <div className={cn(
              // Asaas: Semantic tokens
              'bg-card border border-border rounded-2xl p-6 sticky top-24',
              isEditing && 'ring-2 ring-primary/20'
            )}>
              <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
                <AsaasIcon name="clipboard-list" size={20} />
                {t('checkout.orderSummary', 'Booking Summary')}
              </h2>

              {bookingSummary && (
                <div className="space-y-4">
                  {/* Service */}
                  <div className="pb-4 border-b border-border">
                    <h3 className="font-medium text-foreground">
                      {bookingSummary.title}
                    </h3>
                    <p className="text-sm text-muted-foreground mt-1 flex items-center gap-1">
                      <AsaasIcon name="clock" size={14} />
                      {bookingSummary.duration} {t('common.minutes', 'min')}
                    </p>
                  </div>

                  {/* Date & Time */}
                  {bookingContext?.selectedSlot && (
                    <div className="pb-4 border-b border-border space-y-2">
                      <div className="flex items-center gap-2 text-sm">
                        <AsaasIcon name="calendar" size={16} className="text-muted-foreground" />
                        <span className="text-foreground">{bookingContext.selectedDate}</span>
                      </div>
                      <div className="flex items-center gap-2 text-sm">
                        <AsaasIcon name="clock" size={16} className="text-muted-foreground" />
                        <span className="text-foreground">{bookingContext.selectedSlot.displayTime}</span>
                      </div>
                    </div>
                  )}

                  {/* Doctor */}
                  {bookingContext?.selectedResource && (
                    <div className="pb-4 border-b border-border">
                      <div className="flex items-center gap-2 text-sm">
                        <AsaasIcon name="user" size={16} className="text-muted-foreground" />
                        <span className="text-foreground">{bookingContext.selectedResource.name}</span>
                      </div>
                    </div>
                  )}

                  {/* Pricing */}
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">
                        {t('checkout.deposit', 'Deposit')}
                      </span>
                      <span className="font-medium text-foreground">
                        {formatPrice(depositAmount)}
                      </span>
                    </div>
                    
                    {bookingSummary.fullPrice && bookingSummary.fullPrice > depositAmount && (
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">
                          {t('checkout.dueOnArrival', 'Due on arrival')}
                        </span>
                        <span className="text-foreground">
                          {formatPrice(bookingSummary.fullPrice - depositAmount)}
                        </span>
                      </div>
                    )}

                    <div className="flex justify-between pt-2 border-t border-border">
                      <span className="font-semibold text-foreground">
                        {t('checkout.totalDueNow', 'Total Due Now')}
                      </span>
                      <span className="font-semibold text-primary">
                        {formatPrice(depositAmount)}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Cancellation Policy */}
              {cancellationPolicy && (
                <div className="mt-6 p-3 bg-muted/50 rounded-lg">
                  <p className="text-xs text-muted-foreground">
                    <EditableText
                      value={cancellationPolicy}
                      field="cancellationPolicy"
                      blockId={id}
                    />
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

// Form Section Component
function FormSection({
  icon,
  title,
  subtitle,
  isEditing,
  children,
}: {
  icon: string
  title: string
  subtitle?: string
  isEditing: boolean
  children: React.ReactNode
}) {
  return (
    <div className={cn(
      // Asaas: Semantic tokens
      'bg-card border border-border rounded-2xl p-6',
      isEditing && 'ring-2 ring-primary/20'
    )}>
      <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
        <AsaasIcon name={icon} size={20} />
        {title}
        {subtitle && (
          <span className="text-sm font-normal text-muted-foreground">
            ({subtitle})
          </span>
        )}
      </h2>
      {children}
    </div>
  )
}

// Form Field Component with RTL support
function FormField({
  label,
  value,
  onChange,
  error,
  required,
  type = 'text',
  multiline,
  placeholder,
  dir,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  error?: string
  required?: boolean
  type?: string
  multiline?: boolean
  placeholder?: string
  dir?: 'ltr' | 'rtl'
}) {
  const InputComponent = multiline ? 'textarea' : 'input'
  
  return (
    <div>
      <label className="block text-sm font-medium text-foreground mb-1">
        {label}
        {required && <span className="text-destructive ms-1">*</span>}
      </label>
      <InputComponent
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        dir={dir}
        rows={multiline ? 3 : undefined}
        className={cn(
          'w-full px-4 py-2 rounded-lg',
          // Asaas: Semantic tokens for form fields
          'border bg-background text-foreground',
          'focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary',
          'placeholder:text-muted-foreground',
          error ? 'border-destructive' : 'border-border'
        )}
      />
      {error && (
        <p className="text-xs text-destructive mt-1 flex items-center gap-1">
          <AsaasIcon name="alert-circle" size={12} />
          {error}
        </p>
      )}
    </div>
  )
}
```

## Add Custom Translations

Update `src/i18n/userLocales.ts` to add checkout translations:

```typescript
export const customLocales = {
  en: {
    // ... existing translations ...
    checkout: {
      contactInfo: 'Contact Information',
      insurance: 'Insurance Information',
      howDidYouHear: 'How did you hear about us?',
      payment: 'Payment',
      processing: 'Processing...',
      payNow: 'Pay',
      orderSummary: 'Booking Summary',
      deposit: 'Deposit',
      dueOnArrival: 'Due on arrival',
      totalDueNow: 'Total Due Now',
    },
    form: {
      firstName: 'First Name',
      lastName: 'Last Name',
      email: 'Email',
      phone: 'Phone',
      notes: 'Special Requests or Notes',
      notesPlaceholder: 'Any allergies, special requirements, or questions?',
      insuranceProvider: 'Insurance Provider',
      insurancePlaceholder: 'e.g., Bupa, Cigna',
      policyNumber: 'Policy Number',
    },
    validation: {
      required: 'This field is required',
      invalidEmail: 'Invalid email address',
    },
    common: {
      optional: 'Optional',
      // ... other common translations ...
    },
  },
  ar: {
    // ... existing translations ...
    checkout: {
      contactInfo: 'معلومات الاتصال',
      insurance: 'معلومات التأمين',
      howDidYouHear: 'كيف سمعت عنا؟',
      payment: 'الدفع',
      processing: 'جاري المعالجة...',
      payNow: 'ادفع',
      orderSummary: 'ملخص الحجز',
      deposit: 'العربون',
      dueOnArrival: 'المستحق عند الوصول',
      totalDueNow: 'المجموع المستحق الآن',
    },
    form: {
      firstName: 'الاسم الأول',
      lastName: 'اسم العائلة',
      email: 'البريد الإلكتروني',
      phone: 'الهاتف',
      notes: 'طلبات خاصة أو ملاحظات',
      notesPlaceholder: 'أي حساسية أو متطلبات خاصة أو أسئلة؟',
      insuranceProvider: 'شركة التأمين',
      insurancePlaceholder: 'مثال: بوبا، سيجنا',
      policyNumber: 'رقم البوليصة',
    },
    validation: {
      required: 'هذا الحقل مطلوب',
      invalidEmail: 'بريد إلكتروني غير صالح',
    },
    common: {
      optional: 'اختياري',
    },
  },
  it: {
    // ... existing translations ...
    checkout: {
      contactInfo: 'Informazioni di Contatto',
      insurance: 'Informazioni Assicurazione',
      howDidYouHear: 'Come hai sentito parlare di noi?',
      payment: 'Pagamento',
      processing: 'Elaborazione...',
      payNow: 'Paga',
      orderSummary: 'Riepilogo Prenotazione',
      deposit: 'Deposito',
      dueOnArrival: 'Da pagare all\'arrivo',
      totalDueNow: 'Totale Dovuto Ora',
    },
    form: {
      firstName: 'Nome',
      lastName: 'Cognome',
      email: 'Email',
      phone: 'Telefono',
      notes: 'Richieste Speciali o Note',
      notesPlaceholder: 'Allergie, requisiti speciali o domande?',
      insuranceProvider: 'Compagnia Assicurativa',
      insurancePlaceholder: 'es., Bupa, Cigna',
      policyNumber: 'Numero Polizza',
    },
    validation: {
      required: 'Questo campo è richiesto',
      invalidEmail: 'Indirizzo email non valido',
    },
    common: {
      optional: 'Facoltativo',
    },
  },
}
```

## Create Index Export

Create `src/blocks/ClinicCheckout/index.ts`:

```typescript
export { ClinicCheckoutBlock } from './config'
export { ClinicCheckout } from './Component'
```

## Register the Block

Update `src/payload.config.ts`:

```typescript
import { ClinicCheckoutBlock } from './blocks/ClinicCheckout'

export default buildConfig({
  plugins: [
    asaasPlugin({
      extraBlocks: [
        DoctorCardBlock,
        ClinicBookingCardBlock,
        ClinicCheckoutBlock,  // Add this
      ],
    }),
  ],
})
```

Update `src/app/(frontend)/blockRegistry.ts`:

```typescript
import { registerBlockComponents } from '@bunyaan/asaas/blocks'
import { DoctorCard } from '@/blocks/DoctorCard/Component'
import { ClinicBookingCard } from '@/blocks/ClinicBookingCard/Component'
import { ClinicCheckout } from '@/blocks/ClinicCheckout/Component'

registerBlockComponents({
  'doctor-card': DoctorCard,
  'clinic-booking-card': ClinicBookingCard,
  'clinic-checkout': ClinicCheckout,
})
```

## Regenerate Types

```bash
pnpm generate:types
pnpm generate:importmap
```

Restart the dev server.

## Add Block to Checkout Page

1. Go to `/admin` → **Collections** → **Pages**
2. Create or edit the **Checkout** page
3. Add **Clinic Checkout** block
4. Configure:
   - **Heading**: "Complete Your Booking"
   - **Subheading**: "Please fill in your details to confirm your appointment"
   - **Show Trust Badges**: ✓
   - **Trust Badges**: Configure icons and text
   - **Collect Insurance Info**: ✓ (optional)
   - **Collect Referral Source**: ✓
   - **Cancellation Policy**: Enter your policy text
5. Save

## Translate the Block

Switch to Arabic:
- **Heading**: "أكمل حجزك"
- **Subheading**: "يرجى ملء بياناتك لتأكيد موعدك"
- **Trust Badges**:
  - "دفع آمن" (lock icon)
  - "بيانات محمية" (shield icon)
  - "تأكيد فوري" (check-circle icon)
- **Referral Options**:
  - "بحث جوجل"
  - "وسائل التواصل الاجتماعي"
  - "صديق أو عائلة"
  - "أخرى"
- **Cancellation Policy**: "إلغاء مجاني حتى 24 ساعة قبل موعدك."

## Test Asaas Features

### 1. Theme Support
1. Toggle dark mode
2. Verify:
   - ✅ All cards adapt (bg-card, border-border)
   - ✅ Form fields style correctly
   - ✅ Trust badges icons use primary color
   - ✅ Error states use destructive tokens

### 2. RTL Support
1. Switch to Arabic
2. Verify:
   - ✅ Form labels align right
   - ✅ Trust badges flow correctly
   - ✅ Email/phone fields stay LTR (intentional)
   - ✅ Sidebar positions correctly

### 3. Frontend Editor
1. Log in as admin
2. Visit the checkout page
3. Click edit toolbar
4. Edit heading, subheading, cancellation policy inline
5. Replace security badge image
6. Changes save automatically

### 4. Auth Integration
1. Log in as a customer
2. Visit checkout
3. Verify form prefills with user data

### 5. Complete Flow Test
1. Start at booking page → Select service → Pick time
2. Fill checkout form
3. Use test card: `4242 4242 4242 4242`
4. Complete payment
5. Verify confirmation page

## Asaas Features Used

| Feature | Usage |
|---------|-------|
| `editableImageField` | Security badge image |
| `buttonField` | Submit button customization |
| `iconField` | Trust badges & referral options |
| `commonBlockFields` | Background, section header |
| `useLocale()` | RTL direction, translations |
| `useTheme()` | Dark mode detection |
| `useCurrency()` | Price formatting |
| `useAuth()` | User data prefill |
| `useCheckout()` | Payment processing |
| `useBookingContext()` | Booking state access |
| `useFrontendEdit()` | Edit mode detection |
| `EditableText` | Inline text editing |
| `EditableImage` | Inline image editing |
| `AsaasButton` | Theme-aware buttons |
| `AsaasIcon` | Dynamic icon component |
| `MediaRenderer` | Image rendering |
| `PaymentElement` | Stripe integration |
| `resolveButtonFieldProps` | buttonField → props |
| Semantic tokens | Throughout the UI |

## Custom Blocks Summary

You've now created 3 Asaas-powered custom blocks:

| Block | Purpose | Key Asaas Features |
|-------|---------|-------------------|
| `DoctorCard` | Showcase clinic doctors | editableImageField, iconField, EditableText |
| `ClinicBookingCard` | Branded booking wizard | useBookingFlow, commonBlockFields, AsaasIcon |
| `ClinicCheckout` | Branded checkout form | useCheckout, PaymentElement, useAuth |

Each block demonstrates:
- Schema design with Asaas field helpers
- Complex UI with semantic tokens
- Integration with Asaas SDK hooks
- Full localization with RTL support
- Theme-aware light/dark mode styling
- Frontend Editor inline editing

## Next Step

Let's customize the email notifications sent when patients book or contact you.

→ [Part 13: Email Templates](./13-email-templates.md)

---

← [Back to Documentation](../README.md)
