← [Back to Documentation](../README.md)

---

# Part 12: Custom Checkout UI Block

Let's create a branded checkout block that matches our clinic's professional look.

## Why Custom Checkout UI?

The built-in checkout works well, but a custom checkout lets you:
- Match your brand's visual identity
- Simplify the flow for your use case
- Add custom fields (insurance info, referral source)
- Show trust signals and guarantees

## Plan the Block

Our `ClinicCheckout` block will:
- Display booking/order summary prominently
- Show a clean, single-page checkout form
- Integrate with Stripe payment
- Support guest and logged-in users
- Handle both booking deposits and product purchases

## Create Block Schema

Create `src/blocks/ClinicCheckout/config.ts`:

```typescript
import type { Block } from 'payload'

export const ClinicCheckoutBlock: Block = {
  slug: 'clinic-checkout',
  labels: {
    singular: 'Clinic Checkout',
    plural: 'Clinic Checkouts',
  },
  fields: [
    {
      name: 'heading',
      type: 'text',
      label: 'Heading',
      defaultValue: 'Complete Your Booking',
      localized: true,
    },
    {
      name: 'subheading',
      type: 'text',
      label: 'Subheading',
      defaultValue: 'Please fill in your details to confirm your appointment',
      localized: true,
    },
    {
      name: 'showTrustBadges',
      type: 'checkbox',
      label: 'Show trust badges (secure payment, etc.)',
      defaultValue: true,
    },
    {
      name: 'trustBadges',
      type: 'array',
      label: 'Trust Badges',
      admin: {
        condition: (data) => data.showTrustBadges,
      },
      fields: [
        {
          name: 'icon',
          type: 'select',
          options: [
            { label: 'Shield', value: 'shield' },
            { label: 'Lock', value: 'lock' },
            { label: 'Check Circle', value: 'check-circle' },
            { label: 'Award', value: 'award' },
            { label: 'Clock', value: 'clock' },
          ],
        },
        {
          name: 'text',
          type: 'text',
          localized: true,
        },
      ],
      defaultValue: [
        { icon: 'lock', text: 'Secure Payment' },
        { icon: 'shield', text: 'Data Protected' },
        { icon: 'check-circle', text: 'Instant Confirmation' },
      ],
    },
    {
      name: 'collectInsuranceInfo',
      type: 'checkbox',
      label: 'Collect dental insurance information',
      defaultValue: false,
    },
    {
      name: 'collectReferralSource',
      type: 'checkbox',
      label: 'Ask how they heard about us',
      defaultValue: true,
    },
    {
      name: 'referralOptions',
      type: 'array',
      label: 'Referral Source Options',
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
      ],
      defaultValue: [
        { value: 'google', label: 'Google Search' },
        { value: 'social', label: 'Social Media' },
        { value: 'friend', label: 'Friend or Family' },
        { value: 'other', label: 'Other' },
      ],
    },
    {
      name: 'alternateBgColor',
      type: 'checkbox',
      label: 'Use alternate background',
      defaultValue: false,
    },
  ],
}
```

## Create the Checkout Component

Create `src/blocks/ClinicCheckout/Component.tsx`:

```tsx
'use client'

import React, { useState } from 'react'
import { cn } from '@bunyaan/asaas/utils'
import { AsaasButton, AsaasIcon, Input } from '@bunyaan/asaas/ui'
import { useLocale, useCurrency, useAuth } from '@bunyaan/asaas/providers'
import { useCheckout, useBookingContext } from '@bunyaan/asaas/sdk'
import { PaymentElement } from '@bunyaan/asaas/payments'
import { EditableText } from '@bunyaan/asaas/frontend-editor'

interface TrustBadge {
  icon: string
  text: string
}

interface ReferralOption {
  value: string
  label: string
}

interface Props {
  id: string
  heading?: string
  subheading?: string
  showTrustBadges?: boolean
  trustBadges?: TrustBadge[]
  collectInsuranceInfo?: boolean
  collectReferralSource?: boolean
  referralOptions?: ReferralOption[]
  alternateBgColor?: boolean
}

export function ClinicCheckout({
  id,
  heading,
  subheading,
  showTrustBadges = true,
  trustBadges = [],
  collectInsuranceInfo = false,
  collectReferralSource = true,
  referralOptions = [],
  alternateBgColor,
}: Props) {
  const { dir, t } = useLocale()
  const { formatPrice } = useCurrency()
  const { user, isAuthenticated } = useAuth()
  
  // Get booking context if coming from booking flow
  const bookingContext = useBookingContext()
  
  // Checkout state
  const {
    customerInfo,
    setCustomerInfo,
    paymentMethod,
    processPayment,
    isProcessing,
    error,
  } = useCheckout()

  // Form state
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
    // Clear error when user types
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

    // Update customer info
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

    // Process payment
    await processPayment()
  }

  // Calculate totals
  const bookingSummary = bookingContext?.selectedService
  const depositAmount = bookingSummary?.depositAmount || 0

  return (
    <section
      dir={dir}
      className={cn(
        'py-16',
        alternateBgColor ? 'bg-surface' : 'bg-background'
      )}
    >
      <div className="container max-w-5xl">
        {/* Header */}
        <div className="text-center mb-10">
          {heading && (
            <h1 className="text-3xl font-bold text-foreground mb-3">
              <EditableText value={heading} field="heading" blockId={id} />
            </h1>
          )}
          {subheading && (
            <p className="text-muted-foreground text-lg">
              <EditableText value={subheading} field="subheading" blockId={id} />
            </p>
          )}
        </div>

        {/* Trust Badges */}
        {showTrustBadges && trustBadges.length > 0 && (
          <div className="flex justify-center gap-6 mb-10">
            {trustBadges.map((badge, index) => (
              <div key={index} className="flex items-center gap-2 text-sm text-muted-foreground">
                <AsaasIcon name={badge.icon} size={18} className="text-primary" />
                <span>{badge.text}</span>
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Form */}
          <div className="lg:col-span-2">
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Contact Information */}
              <div className="bg-card border border-border rounded-2xl p-6">
                <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
                  <AsaasIcon name="user" size={20} />
                  {t('checkout.contactInfo', 'Contact Information')}
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    label={t('form.firstName', 'First Name')}
                    value={formData.firstName}
                    onChange={(v) => handleInputChange('firstName', v)}
                    error={formErrors.firstName}
                    required
                  />
                  <FormField
                    label={t('form.lastName', 'Last Name')}
                    value={formData.lastName}
                    onChange={(v) => handleInputChange('lastName', v)}
                    error={formErrors.lastName}
                    required
                  />
                  <FormField
                    label={t('form.email', 'Email')}
                    type="email"
                    value={formData.email}
                    onChange={(v) => handleInputChange('email', v)}
                    error={formErrors.email}
                    required
                  />
                  <FormField
                    label={t('form.phone', 'Phone')}
                    type="tel"
                    value={formData.phone}
                    onChange={(v) => handleInputChange('phone', v)}
                    error={formErrors.phone}
                    required
                  />
                </div>

                <div className="mt-4">
                  <FormField
                    label={t('form.notes', 'Special Requests or Notes')}
                    value={formData.notes}
                    onChange={(v) => handleInputChange('notes', v)}
                    multiline
                    placeholder={t('form.notesPlaceholder', 'Any allergies, special requirements, or questions?')}
                  />
                </div>
              </div>

              {/* Insurance Information (optional) */}
              {collectInsuranceInfo && (
                <div className="bg-card border border-border rounded-2xl p-6">
                  <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
                    <AsaasIcon name="shield" size={20} />
                    {t('checkout.insurance', 'Insurance Information')}
                    <span className="text-sm font-normal text-muted-foreground">
                      ({t('common.optional', 'Optional')})
                    </span>
                  </h2>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField
                      label={t('form.insuranceProvider', 'Insurance Provider')}
                      value={formData.insuranceProvider}
                      onChange={(v) => handleInputChange('insuranceProvider', v)}
                      placeholder={t('form.insurancePlaceholder', 'e.g., Bupa, Cigna')}
                    />
                    <FormField
                      label={t('form.policyNumber', 'Policy Number')}
                      value={formData.insurancePolicyNumber}
                      onChange={(v) => handleInputChange('insurancePolicyNumber', v)}
                    />
                  </div>
                </div>
              )}

              {/* Referral Source (optional) */}
              {collectReferralSource && referralOptions.length > 0 && (
                <div className="bg-card border border-border rounded-2xl p-6">
                  <h2 className="text-lg font-semibold text-foreground mb-4">
                    {t('checkout.howDidYouHear', 'How did you hear about us?')}
                  </h2>

                  <div className="flex flex-wrap gap-2">
                    {referralOptions.map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => handleInputChange('referralSource', option.value)}
                        className={cn(
                          'px-4 py-2 rounded-lg border transition-all',
                          formData.referralSource === option.value
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-border hover:border-primary'
                        )}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Payment */}
              <div className="bg-card border border-border rounded-2xl p-6">
                <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
                  <AsaasIcon name="credit-card" size={20} />
                  {t('checkout.payment', 'Payment')}
                </h2>

                <PaymentElement
                  amount={depositAmount}
                  onReady={() => {}}
                  onError={(err) => console.error(err)}
                />
              </div>

              {/* Error Message */}
              {error && (
                <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-4 text-destructive">
                  {error}
                </div>
              )}

              {/* Submit Button */}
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
            </form>
          </div>

          {/* Order Summary Sidebar */}
          <div className="lg:col-span-1">
            <div className="bg-card border border-border rounded-2xl p-6 sticky top-24">
              <h2 className="text-lg font-semibold text-foreground mb-4">
                {t('checkout.orderSummary', 'Booking Summary')}
              </h2>

              {bookingSummary && (
                <div className="space-y-4">
                  {/* Service */}
                  <div className="pb-4 border-b border-border">
                    <h3 className="font-medium text-foreground">
                      {bookingSummary.title}
                    </h3>
                    <p className="text-sm text-muted-foreground mt-1">
                      {bookingSummary.duration} {t('common.minutes', 'min')}
                    </p>
                  </div>

                  {/* Date & Time */}
                  {bookingContext?.selectedSlot && (
                    <div className="pb-4 border-b border-border">
                      <div className="flex items-center gap-2 text-sm">
                        <AsaasIcon name="calendar" size={16} className="text-muted-foreground" />
                        <span>{bookingContext.selectedDate}</span>
                      </div>
                      <div className="flex items-center gap-2 text-sm mt-2">
                        <AsaasIcon name="clock" size={16} className="text-muted-foreground" />
                        <span>{bookingContext.selectedSlot.displayTime}</span>
                      </div>
                    </div>
                  )}

                  {/* Doctor */}
                  {bookingContext?.selectedResource && (
                    <div className="pb-4 border-b border-border">
                      <div className="flex items-center gap-2 text-sm">
                        <AsaasIcon name="user" size={16} className="text-muted-foreground" />
                        <span>{bookingContext.selectedResource.name}</span>
                      </div>
                    </div>
                  )}

                  {/* Pricing */}
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">
                        {t('checkout.deposit', 'Deposit')}
                      </span>
                      <span className="font-medium">
                        {formatPrice(depositAmount)}
                      </span>
                    </div>
                    
                    {bookingSummary.fullPrice && bookingSummary.fullPrice > depositAmount && (
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">
                          {t('checkout.dueOnArrival', 'Due on arrival')}
                        </span>
                        <span>
                          {formatPrice(bookingSummary.fullPrice - depositAmount)}
                        </span>
                      </div>
                    )}

                    <div className="flex justify-between pt-2 border-t border-border">
                      <span className="font-semibold">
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
              <div className="mt-6 p-3 bg-muted/50 rounded-lg">
                <p className="text-xs text-muted-foreground">
                  {t('checkout.cancellationPolicy', 'Free cancellation up to 24 hours before your appointment. Deposit is refundable if cancelled within policy.')}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

// Helper Form Field Component
function FormField({
  label,
  value,
  onChange,
  error,
  required,
  type = 'text',
  multiline,
  placeholder,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  error?: string
  required?: boolean
  type?: string
  multiline?: boolean
  placeholder?: string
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
        rows={multiline ? 3 : undefined}
        className={cn(
          'w-full px-4 py-2 rounded-lg border bg-background text-foreground',
          'focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary',
          error ? 'border-destructive' : 'border-border'
        )}
      />
      {error && (
        <p className="text-xs text-destructive mt-1">{error}</p>
      )}
    </div>
  )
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
2. Find or create the **Checkout** page
3. Remove existing checkout block
4. Add **Clinic Checkout** block
5. Configure:
   - **Heading**: "Complete Your Booking"
   - **Subheading**: "Please fill in your details to confirm your appointment"
   - **Show Trust Badges**: ✓
   - **Collect Insurance Info**: ✓ (optional for your clinic)
   - **Collect Referral Source**: ✓
6. Save

## Translate the Block

Switch to Arabic:
- **Heading**: "أكمل حجزك"
- **Subheading**: "يرجى ملء بياناتك لتأكيد موعدك"
- **Trust Badges**:
  - "دفع آمن"
  - "بيانات محمية"
  - "تأكيد فوري"
- **Referral Options**:
  - "بحث جوجل"
  - "وسائل التواصل الاجتماعي"
  - "صديق أو عائلة"
  - "أخرى"

Switch to Italian and translate similarly.

## Test the Custom Checkout

1. Go through the booking flow to reach checkout
2. Verify:
   - ✅ Booking summary displays correctly
   - ✅ Form validation works
   - ✅ Trust badges appear
   - ✅ Insurance fields show (if enabled)
   - ✅ Referral source buttons work
   - ✅ Payment element loads
   - ✅ Responsive on mobile
   - ✅ RTL layout in Arabic

## Test Complete Flow

1. Start at [http://localhost:3030/booking](http://localhost:3030/booking)
2. Select a service → Pick date/time → Continue
3. Fill checkout form
4. Use test card: `4242 4242 4242 4242`
5. Complete payment
6. Verify confirmation page shows

## What We've Done

✅ Created custom checkout block schema  
✅ Built form with validation  
✅ Integrated payment processing  
✅ Added optional fields (insurance, referral)  
✅ Created booking summary sidebar  
✅ Added trust badges  
✅ Supported all 3 languages  
✅ Tested complete booking → checkout flow

## Customization Ideas

- Add appointment reminders opt-in
- Show doctor photo in summary
- Add promo code field
- Include terms and conditions checkbox
- Add emergency contact fields

## Full Custom Blocks Summary

You've now created 3 custom blocks:

| Block | Purpose |
|-------|---------|
| `DoctorCard` | Showcase clinic doctors |
| `ClinicBookingCard` | Branded booking wizard |
| `ClinicCheckout` | Branded checkout form |

These blocks demonstrate:
- Schema design with localized fields
- Complex UI with multiple steps
- Integration with Asaas SDK hooks
- Form validation and error handling
- Payment processing
- Responsive and RTL design

## Next Step

Let's customize the email notifications sent when patients book or contact you.

→ [Part 13: Email Templates](./13-email-templates.md)

---

← [Back to Documentation](../README.md)
