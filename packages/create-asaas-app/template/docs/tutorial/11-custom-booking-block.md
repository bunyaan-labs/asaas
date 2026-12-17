← [Back to Documentation](../README.md)

---

# Part 11: Custom Booking UI Block

Let's create a custom booking block with a branded UI that matches our clinic's style.

## Why Custom Booking UI?

The built-in `BookingWizard` works great, but you might want:
- Custom styling that matches your brand
- Different layout (horizontal steps vs. vertical)
- Additional fields or validation
- Integrated service recommendations

## Plan the Block

Our `ClinicBookingCard` block will:
- Show a compact booking form in a card
- Display selected service details
- Integrate with the booking flow
- Support all three languages

## Create Block Schema

Create `src/blocks/ClinicBookingCard/config.ts`:

```typescript
import type { Block } from 'payload'

export const ClinicBookingCardBlock: Block = {
  slug: 'clinic-booking-card',
  labels: {
    singular: 'Clinic Booking Card',
    plural: 'Clinic Booking Cards',
  },
  fields: [
    {
      name: 'heading',
      type: 'text',
      label: 'Heading',
      defaultValue: 'Book Your Appointment',
      localized: true,
    },
    {
      name: 'subheading',
      type: 'text',
      label: 'Subheading',
      defaultValue: 'Select a service and choose your preferred time',
      localized: true,
    },
    {
      name: 'featuredServices',
      type: 'relationship',
      relationTo: 'services',
      hasMany: true,
      label: 'Featured Services',
      admin: {
        description: 'Select services to highlight (leave empty to show all)',
      },
    },
    {
      name: 'showPricing',
      type: 'checkbox',
      label: 'Show pricing on service cards',
      defaultValue: true,
    },
    {
      name: 'compactMode',
      type: 'checkbox',
      label: 'Compact layout (single column)',
      defaultValue: false,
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

## Create the Booking Component

Create `src/blocks/ClinicBookingCard/Component.tsx`:

```tsx
'use client'

import React, { useState } from 'react'
import { cn } from '@bunyaan/asaas/utils'
import { AsaasButton, AsaasIcon } from '@bunyaan/asaas/ui'
import { useLocale, useCurrency } from '@bunyaan/asaas/providers'
import { useBookingFlow } from '@bunyaan/asaas/sdk'
import { EditableText } from '@bunyaan/asaas/frontend-editor'

interface Service {
  id: string
  title: string
  description?: string
  duration: number
  depositAmount?: number
}

interface Props {
  id: string
  heading?: string
  subheading?: string
  featuredServices?: Service[]
  showPricing?: boolean
  compactMode?: boolean
  alternateBgColor?: boolean
}

export function ClinicBookingCard({
  id,
  heading,
  subheading,
  featuredServices,
  showPricing = true,
  compactMode = false,
  alternateBgColor,
}: Props) {
  const { dir, t } = useLocale()
  const { formatPrice, currency } = useCurrency()
  
  const {
    services: allServices,
    selectedService,
    setSelectedService,
    availableSlots,
    selectedSlot,
    setSelectedSlot,
    selectedDate,
    setSelectedDate,
    resources,
    selectedResource,
    setSelectedResource,
    goToCheckout,
    isLoading,
  } = useBookingFlow()

  // Use featured services or fall back to all
  const displayServices = featuredServices?.length 
    ? featuredServices 
    : allServices

  const [step, setStep] = useState<'service' | 'datetime' | 'confirm'>('service')

  const handleServiceSelect = (service: Service) => {
    setSelectedService(service)
    setStep('datetime')
  }

  const handleSlotSelect = (slot: any) => {
    setSelectedSlot(slot)
    setStep('confirm')
  }

  const handleConfirm = () => {
    goToCheckout()
  }

  return (
    <section
      dir={dir}
      className={cn(
        'py-16',
        alternateBgColor ? 'bg-surface' : 'bg-background'
      )}
    >
      <div className="container max-w-4xl">
        {/* Header */}
        <div className="text-center mb-10">
          {heading && (
            <h2 className="text-3xl font-bold text-foreground mb-3">
              <EditableText value={heading} field="heading" blockId={id} />
            </h2>
          )}
          {subheading && (
            <p className="text-muted-foreground text-lg">
              <EditableText value={subheading} field="subheading" blockId={id} />
            </p>
          )}
        </div>

        {/* Progress Steps */}
        <div className="flex justify-center mb-8">
          <div className="flex items-center gap-2">
            <StepIndicator 
              number={1} 
              label={t('booking.service', 'Service')}
              active={step === 'service'} 
              completed={step !== 'service'} 
            />
            <div className="w-12 h-0.5 bg-border" />
            <StepIndicator 
              number={2} 
              label={t('booking.dateTime', 'Date & Time')}
              active={step === 'datetime'} 
              completed={step === 'confirm'} 
            />
            <div className="w-12 h-0.5 bg-border" />
            <StepIndicator 
              number={3} 
              label={t('booking.confirm', 'Confirm')}
              active={step === 'confirm'} 
              completed={false} 
            />
          </div>
        </div>

        {/* Step Content */}
        <div className="bg-card border border-border rounded-2xl p-6 md:p-8">
          {/* Step 1: Select Service */}
          {step === 'service' && (
            <div>
              <h3 className="text-xl font-semibold text-foreground mb-6">
                {t('booking.selectService', 'Select a Service')}
              </h3>
              
              <div className={cn(
                'grid gap-4',
                compactMode ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'
              )}>
                {displayServices?.map((service) => (
                  <button
                    key={service.id}
                    onClick={() => handleServiceSelect(service)}
                    className={cn(
                      'p-4 rounded-xl border-2 text-start transition-all',
                      'hover:border-primary hover:bg-primary/5',
                      selectedService?.id === service.id
                        ? 'border-primary bg-primary/5'
                        : 'border-border'
                    )}
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="font-semibold text-foreground">
                          {service.title}
                        </h4>
                        {service.description && (
                          <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                            {service.description}
                          </p>
                        )}
                        <div className="flex items-center gap-3 mt-2 text-sm text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <AsaasIcon name="clock" size={14} />
                            {service.duration} {t('common.minutes', 'min')}
                          </span>
                        </div>
                      </div>
                      {showPricing && service.depositAmount && (
                        <span className="text-primary font-semibold">
                          {formatPrice(service.depositAmount)}
                        </span>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Step 2: Select Date & Time */}
          {step === 'datetime' && (
            <div>
              <div className="flex items-center gap-2 mb-6">
                <button 
                  onClick={() => setStep('service')}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <AsaasIcon name="arrow-left" size={20} />
                </button>
                <h3 className="text-xl font-semibold text-foreground">
                  {t('booking.selectDateTime', 'Select Date & Time')}
                </h3>
              </div>

              {/* Selected service summary */}
              <div className="bg-muted/50 rounded-lg p-3 mb-6">
                <span className="text-sm text-muted-foreground">
                  {t('booking.selectedService', 'Selected')}:
                </span>
                <span className="font-medium text-foreground ms-2">
                  {selectedService?.title}
                </span>
              </div>

              {/* Resource Selection (if multiple doctors) */}
              {resources && resources.length > 1 && (
                <div className="mb-6">
                  <label className="block text-sm font-medium text-foreground mb-2">
                    {t('booking.selectDoctor', 'Select Doctor')}
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {resources.map((resource) => (
                      <button
                        key={resource.id}
                        onClick={() => setSelectedResource(resource)}
                        className={cn(
                          'px-4 py-2 rounded-lg border transition-all',
                          selectedResource?.id === resource.id
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-border hover:border-primary'
                        )}
                      >
                        {resource.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Date Picker */}
              <div className="mb-6">
                <label className="block text-sm font-medium text-foreground mb-2">
                  {t('booking.selectDate', 'Select Date')}
                </label>
                <input
                  type="date"
                  value={selectedDate || ''}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  min={new Date().toISOString().split('T')[0]}
                  className="w-full px-4 py-2 rounded-lg border border-border bg-background text-foreground"
                />
              </div>

              {/* Time Slots */}
              {selectedDate && (
                <div>
                  <label className="block text-sm font-medium text-foreground mb-2">
                    {t('booking.availableSlots', 'Available Times')}
                  </label>
                  
                  {isLoading ? (
                    <div className="text-center py-8 text-muted-foreground">
                      {t('common.loading', 'Loading...')}
                    </div>
                  ) : availableSlots?.length > 0 ? (
                    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
                      {availableSlots.map((slot) => (
                        <button
                          key={slot.time}
                          onClick={() => handleSlotSelect(slot)}
                          className={cn(
                            'px-3 py-2 rounded-lg border text-sm transition-all',
                            selectedSlot?.time === slot.time
                              ? 'border-primary bg-primary text-primary-foreground'
                              : 'border-border hover:border-primary'
                          )}
                        >
                          {slot.displayTime}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="text-center py-8 text-muted-foreground">
                      {t('booking.noSlots', 'No available slots for this date')}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Step 3: Confirm */}
          {step === 'confirm' && (
            <div>
              <div className="flex items-center gap-2 mb-6">
                <button 
                  onClick={() => setStep('datetime')}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <AsaasIcon name="arrow-left" size={20} />
                </button>
                <h3 className="text-xl font-semibold text-foreground">
                  {t('booking.confirmBooking', 'Confirm Booking')}
                </h3>
              </div>

              {/* Booking Summary */}
              <div className="space-y-4 mb-8">
                <SummaryRow 
                  label={t('booking.service', 'Service')} 
                  value={selectedService?.title} 
                />
                {selectedResource && (
                  <SummaryRow 
                    label={t('booking.doctor', 'Doctor')} 
                    value={selectedResource.name} 
                  />
                )}
                <SummaryRow 
                  label={t('booking.date', 'Date')} 
                  value={selectedDate} 
                />
                <SummaryRow 
                  label={t('booking.time', 'Time')} 
                  value={selectedSlot?.displayTime} 
                />
                <SummaryRow 
                  label={t('booking.duration', 'Duration')} 
                  value={`${selectedService?.duration} ${t('common.minutes', 'min')}`} 
                />
                {selectedService?.depositAmount && (
                  <SummaryRow 
                    label={t('booking.deposit', 'Deposit')} 
                    value={formatPrice(selectedService.depositAmount)}
                    highlight 
                  />
                )}
              </div>

              <AsaasButton
                variant="primary"
                size="lg"
                className="w-full"
                onClick={handleConfirm}
              >
                {t('booking.proceedToPayment', 'Proceed to Payment')}
              </AsaasButton>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

// Helper Components
function StepIndicator({ 
  number, 
  label, 
  active, 
  completed 
}: { 
  number: number
  label: string
  active: boolean
  completed: boolean 
}) {
  return (
    <div className="flex flex-col items-center">
      <div className={cn(
        'w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium',
        active && 'bg-primary text-primary-foreground',
        completed && 'bg-primary/20 text-primary',
        !active && !completed && 'bg-muted text-muted-foreground'
      )}>
        {completed ? '✓' : number}
      </div>
      <span className={cn(
        'text-xs mt-1',
        active ? 'text-primary font-medium' : 'text-muted-foreground'
      )}>
        {label}
      </span>
    </div>
  )
}

function SummaryRow({ 
  label, 
  value, 
  highlight 
}: { 
  label: string
  value?: string
  highlight?: boolean 
}) {
  return (
    <div className="flex justify-between py-2 border-b border-border last:border-0">
      <span className="text-muted-foreground">{label}</span>
      <span className={cn(
        'font-medium',
        highlight ? 'text-primary' : 'text-foreground'
      )}>
        {value}
      </span>
    </div>
  )
}
```

## Create Index Export

Create `src/blocks/ClinicBookingCard/index.ts`:

```typescript
export { ClinicBookingCardBlock } from './config'
export { ClinicBookingCard } from './Component'
```

## Register the Block

Update `src/payload.config.ts`:

```typescript
import { ClinicBookingCardBlock } from './blocks/ClinicBookingCard'

export default buildConfig({
  plugins: [
    asaasPlugin({
      extraBlocks: [
        DoctorCardBlock,
        ClinicBookingCardBlock,  // Add this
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

registerBlockComponents({
  'doctor-card': DoctorCard,
  'clinic-booking-card': ClinicBookingCard,
})
```

## Regenerate Types

```bash
pnpm generate:types
pnpm generate:importmap
```

Restart the dev server.

## Add Block to Booking Page

1. Go to `/admin` → **Collections** → **Pages**
2. Find or create the **Booking** page
3. Remove the existing booking wizard block (if any)
4. Add **Clinic Booking Card** block
5. Configure:
   - **Heading**: "Book Your Appointment"
   - **Subheading**: "Select a service and choose your preferred time"
   - **Featured Services**: Select your most popular services
   - **Show Pricing**: ✓
6. Save

## Translate the Block

Switch to Arabic:
- **Heading**: "احجز موعدك"
- **Subheading**: "اختر الخدمة والوقت المناسب"

Switch to Italian:
- **Heading**: "Prenota il Tuo Appuntamento"
- **Subheading**: "Seleziona un servizio e scegli l'orario preferito"

## Test the Custom Booking Flow

1. Visit [http://localhost:3030/booking](http://localhost:3030/booking)
2. Verify:
   - ✅ Step indicators show progress
   - ✅ Services display with pricing
   - ✅ Date picker works
   - ✅ Time slots appear after selecting date
   - ✅ Summary shows all details
   - ✅ Proceed to Payment button works
   - ✅ RTL layout correct in Arabic

## What We've Done

✅ Created custom booking block schema  
✅ Built multi-step booking component  
✅ Integrated with `useBookingFlow` hook  
✅ Added progress indicators  
✅ Supported featured services  
✅ Added translations  
✅ Registered and tested the block

## Customization Ideas

- Add service images
- Show doctor availability per service
- Add "Popular" badges
- Include estimated wait times
- Add testimonials per service

## Next Step

Let's create a custom checkout block for a branded payment experience.

→ [Part 12: Custom Checkout Block](./12-custom-checkout-block.md)

---

← [Back to Documentation](../README.md)
