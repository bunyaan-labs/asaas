← [Back to Documentation](../README.md)

---

# Part 11: Custom Booking UI Block

Let's create a custom booking block using Asaas-specific features for a branded experience.

## What Makes This Asaas-Specific?

Unlike a generic Payload CMS block, our booking block will use:
- **Asaas Fields**: `editableImageField`, `buttonField`, `iconField`, `commonBlockFields`
- **Theme Integration**: Semantic tokens that adapt to light/dark mode
- **Locale Support**: RTL handling, `t()` translation function
- **Frontend Editor**: Inline editing with `EditableText`, `EditableImage`
- **SDK Hooks**: `useLocale()`, `useTheme()`, `useAsaas()`, `useFrontendEdit()`
- **UI Components**: `AsaasButton`, `AsaasIcon`, `MediaRenderer`

## Plan the Block

The `ClinicBookingCard` block will:
- Show a branded booking form with header image
- Display selected service details with icons
- Integrate with Asaas's booking flow hooks
- Support theme switching and RTL languages
- Allow inline editing from the frontend

## Create Block Schema with Asaas Fields

Create `src/blocks/ClinicBookingCard/config.ts`:

```typescript
import { Block } from 'payload'
import {
  editableImageField,
  buttonField,
  iconField,
} from '@bunyaan/asaas/fields'
import { commonBlockFields } from '@bunyaan/asaas/sdk/schema'

export const ClinicBookingCardBlock: Block = {
  slug: 'clinic-booking-card',
  labels: {
    singular: { en: 'Clinic Booking Card', ar: 'بطاقة حجز العيادة' },
    plural: { en: 'Clinic Booking Cards', ar: 'بطاقات حجز العيادة' },
  },
  interfaceName: 'ClinicBookingCardBlockProps',
  admin: {
    group: 'Reservations',
  },
  fields: [
    // Asaas: commonBlockFields.sectionHeader() provides localized heading/subtitle
    ...commonBlockFields.sectionHeader({
      headingName: 'heading',
      subtitleName: 'subheading',
      includeEyebrow: true,
    }),

    // Asaas: editableImageField for Frontend Editor support
    editableImageField({
      name: 'headerImage',
      label: { en: 'Header Image', ar: 'صورة الرأس' },
      relationTo: 'page-media',
      admin: {
        description: 'Optional banner image above the booking form',
      },
    }),

    // Featured services with icons
    {
      name: 'featuredServices',
      type: 'relationship',
      relationTo: 'services',
      hasMany: true,
      label: { en: 'Featured Services', ar: 'الخدمات المميزة' },
      admin: {
        description: 'Select services to highlight (leave empty to show all)',
      },
    },

    // Asaas: iconField for step indicators
    iconField({
      name: 'serviceIcon',
      label: { en: 'Service Step Icon', ar: 'أيقونة خطوة الخدمة' },
      defaultValue: 'stethoscope',
    }),
    iconField({
      name: 'dateTimeIcon',
      label: { en: 'Date/Time Step Icon', ar: 'أيقونة خطوة التاريخ' },
      defaultValue: 'calendar',
    }),
    iconField({
      name: 'confirmIcon',
      label: { en: 'Confirm Step Icon', ar: 'أيقونة خطوة التأكيد' },
      defaultValue: 'check-circle',
    }),

    // Display options
    {
      name: 'showPricing',
      type: 'checkbox',
      label: { en: 'Show pricing on service cards', ar: 'إظهار الأسعار' },
      defaultValue: true,
    },
    {
      name: 'compactMode',
      type: 'checkbox',
      label: { en: 'Compact layout (single column)', ar: 'تخطيط مضغوط' },
      defaultValue: false,
    },

    // Asaas: buttonField for the final CTA
    buttonField({
      name: 'ctaButton',
      label: { en: 'Proceed Button', ar: 'زر المتابعة' },
      overrides: {
        admin: {
          description: 'Customize the proceed to payment button',
        },
      },
    }),

    // Asaas: commonBlockFields adds alternateBgColor, included automatically
    // But we can also add padding controls manually:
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

## Create the Booking Component with Asaas Features

Create `src/blocks/ClinicBookingCard/Component.tsx`:

```tsx
'use client'

import React, { useState } from 'react'
import { cn } from '@bunyaan/asaas/utils'
import {
  AsaasButton,
  AsaasIcon,
  MediaRenderer,
} from '@bunyaan/asaas/ui'
import { useLocale, useTheme, useCurrency } from '@bunyaan/asaas/providers'
import { useAsaas } from '@bunyaan/asaas/sdk'
import { useBookingFlow } from '@bunyaan/asaas/sdk'
import {
  EditableText,
  EditableImage,
  useFrontendEdit,
} from '@bunyaan/asaas/frontend-editor'
import { resolveButtonFieldProps } from '@bunyaan/asaas/utils'

interface Service {
  id: string
  title: string
  description?: string
  duration: number
  depositAmount?: number
}

interface Props {
  id: string
  eyebrow?: string
  heading?: string
  subheading?: string
  headerImage?: any
  featuredServices?: Service[]
  serviceIcon?: { name: string }
  dateTimeIcon?: { name: string }
  confirmIcon?: { name: string }
  showPricing?: boolean
  compactMode?: boolean
  ctaButton?: any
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

export function ClinicBookingCard({
  id,
  eyebrow,
  heading,
  subheading,
  headerImage,
  featuredServices,
  serviceIcon,
  dateTimeIcon,
  confirmIcon,
  showPricing = true,
  compactMode = false,
  ctaButton,
  alternateBgColor,
  paddingTop = 'md',
  paddingBottom = 'md',
}: Props) {
  // Asaas Hooks
  const { dir, t, locale } = useLocale()           // Locale, RTL & translations
  const { isDark, palette } = useTheme()           // Theme access
  const { formatPrice, currency } = useCurrency()  // Currency formatting
  const { urls } = useAsaas()                      // Site URLs
  const { isEditing, canEdit } = useFrontendEdit() // Frontend Editor state

  // Asaas: useBookingFlow hook for booking state management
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
      dir={dir} // Asaas: RTL support
      className={cn(
        // Asaas: Semantic tokens for theme support
        alternateBgColor ? 'bg-surface' : 'bg-background',
        paddingMap[paddingTop]?.replace('py-', 'pt-'),
        paddingMap[paddingBottom]?.replace('py-', 'pb-'),
      )}
    >
      <div className="container max-w-4xl">
        {/* Header Image with Frontend Editor */}
        {headerImage && (
          <div className="mb-8 rounded-2xl overflow-hidden">
            <EditableImage
              image={headerImage}
              field="headerImage"
              blockId={id}
              className="w-full"
            >
              <MediaRenderer
                media={headerImage}
                className="w-full h-48 md:h-64 object-cover"
                sizes="(max-width: 896px) 100vw, 896px"
              />
            </EditableImage>
          </div>
        )}

        {/* Header with EditableText */}
        <div className="text-center mb-10">
          {eyebrow && (
            <span className="inline-block text-sm font-medium text-primary uppercase tracking-wider mb-2">
              <EditableText value={eyebrow} field="eyebrow" blockId={id} />
            </span>
          )}
          {heading && (
            <h2 className="text-3xl font-bold text-foreground mb-3">
              <EditableText value={heading} field="heading" blockId={id} />
            </h2>
          )}
          {subheading && (
            <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
              <EditableText value={subheading} field="subheading" blockId={id} />
            </p>
          )}
        </div>

        {/* Progress Steps with Asaas Icons */}
        <div className="flex justify-center mb-8">
          <div className="flex items-center gap-2">
            <StepIndicator 
              icon={serviceIcon?.name || 'stethoscope'}
              label={t('booking.service', 'Service')}
              active={step === 'service'} 
              completed={step !== 'service'} 
            />
            <div className={cn(
              'w-12 h-0.5',
              // Asaas: Use semantic border color
              'bg-border'
            )} />
            <StepIndicator 
              icon={dateTimeIcon?.name || 'calendar'}
              label={t('booking.dateTime', 'Date & Time')}
              active={step === 'datetime'} 
              completed={step === 'confirm'} 
            />
            <div className="w-12 h-0.5 bg-border" />
            <StepIndicator 
              icon={confirmIcon?.name || 'check-circle'}
              label={t('booking.confirm', 'Confirm')}
              active={step === 'confirm'} 
              completed={false} 
            />
          </div>
        </div>

        {/* Step Content */}
        <div className={cn(
          // Asaas: Semantic tokens
          'bg-card border border-border rounded-2xl p-6 md:p-8',
          // Show edit indicator when editing
          isEditing && 'ring-2 ring-primary/20'
        )}>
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
                  <ServiceCard
                    key={service.id}
                    service={service}
                    isSelected={selectedService?.id === service.id}
                    onSelect={() => handleServiceSelect(service)}
                    showPricing={showPricing}
                    formatPrice={formatPrice}
                    t={t}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Step 2: Select Date & Time */}
          {step === 'datetime' && (
            <DateTimeStep
              selectedService={selectedService}
              selectedDate={selectedDate}
              setSelectedDate={setSelectedDate}
              availableSlots={availableSlots}
              selectedSlot={selectedSlot}
              onSlotSelect={handleSlotSelect}
              resources={resources}
              selectedResource={selectedResource}
              setSelectedResource={setSelectedResource}
              isLoading={isLoading}
              onBack={() => setStep('service')}
              t={t}
              locale={locale}
            />
          )}

          {/* Step 3: Confirm */}
          {step === 'confirm' && (
            <ConfirmStep
              selectedService={selectedService}
              selectedDate={selectedDate}
              selectedSlot={selectedSlot}
              selectedResource={selectedResource}
              formatPrice={formatPrice}
              onBack={() => setStep('datetime')}
              onConfirm={handleConfirm}
              ctaButton={ctaButton}
              t={t}
            />
          )}
        </div>
      </div>
    </section>
  )
}

// Service Card with Asaas styling
function ServiceCard({
  service,
  isSelected,
  onSelect,
  showPricing,
  formatPrice,
  t,
}: {
  service: Service
  isSelected: boolean
  onSelect: () => void
  showPricing: boolean
  formatPrice: (amount: number) => string
  t: (key: string, fallback?: string) => string
}) {
  return (
    <button
      onClick={onSelect}
      className={cn(
        // Asaas: Semantic tokens for theme support
        'p-4 rounded-xl border-2 text-start transition-all',
        'hover:border-primary hover:bg-primary/5',
        isSelected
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
              {/* Asaas: AsaasIcon component */}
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
  )
}

// Step Indicator with Asaas Icon
function StepIndicator({ 
  icon, 
  label, 
  active, 
  completed 
}: { 
  icon: string
  label: string
  active: boolean
  completed: boolean 
}) {
  return (
    <div className="flex flex-col items-center">
      <div className={cn(
        'w-10 h-10 rounded-full flex items-center justify-center',
        // Asaas: Semantic token classes
        active && 'bg-primary text-primary-foreground',
        completed && 'bg-primary/20 text-primary',
        !active && !completed && 'bg-muted text-muted-foreground'
      )}>
        {/* Asaas: AsaasIcon with dynamic name */}
        {completed ? (
          <AsaasIcon name="check" size={18} />
        ) : (
          <AsaasIcon name={icon} size={18} />
        )}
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

// Date/Time Step
function DateTimeStep({
  selectedService,
  selectedDate,
  setSelectedDate,
  availableSlots,
  selectedSlot,
  onSlotSelect,
  resources,
  selectedResource,
  setSelectedResource,
  isLoading,
  onBack,
  t,
  locale,
}: any) {
  return (
    <div>
      <div className="flex items-center gap-2 mb-6">
        <button 
          onClick={onBack}
          className="text-muted-foreground hover:text-foreground transition-colors"
        >
          <AsaasIcon name="arrow-left" size={20} />
        </button>
        <h3 className="text-xl font-semibold text-foreground">
          {t('booking.selectDateTime', 'Select Date & Time')}
        </h3>
      </div>

      {/* Selected service summary */}
      <div className="bg-muted/50 rounded-lg p-3 mb-6 flex items-center gap-2">
        <AsaasIcon name="check-circle" size={16} className="text-primary" />
        <span className="text-sm text-muted-foreground">
          {t('booking.selectedService', 'Selected')}:
        </span>
        <span className="font-medium text-foreground">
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
            {resources.map((resource: any) => (
              <AsaasButton
                key={resource.id}
                variant={selectedResource?.id === resource.id ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setSelectedResource(resource)}
              >
                {resource.name}
              </AsaasButton>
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
          className={cn(
            'w-full px-4 py-2 rounded-lg',
            // Asaas: Semantic tokens
            'border border-border bg-background text-foreground',
            'focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary'
          )}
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
              <AsaasIcon name="loader" className="animate-spin mx-auto mb-2" size={24} />
              {t('common.loading', 'Loading...')}
            </div>
          ) : availableSlots?.length > 0 ? (
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
              {availableSlots.map((slot: any) => (
                <AsaasButton
                  key={slot.time}
                  variant={selectedSlot?.time === slot.time ? 'primary' : 'outline'}
                  size="sm"
                  onClick={() => onSlotSelect(slot)}
                >
                  {slot.displayTime}
                </AsaasButton>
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
  )
}

// Confirm Step
function ConfirmStep({
  selectedService,
  selectedDate,
  selectedSlot,
  selectedResource,
  formatPrice,
  onBack,
  onConfirm,
  ctaButton,
  t,
}: any) {
  return (
    <div>
      <div className="flex items-center gap-2 mb-6">
        <button 
          onClick={onBack}
          className="text-muted-foreground hover:text-foreground transition-colors"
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
          icon="stethoscope"
          label={t('booking.service', 'Service')} 
          value={selectedService?.title} 
        />
        {selectedResource && (
          <SummaryRow 
            icon="user"
            label={t('booking.doctor', 'Doctor')} 
            value={selectedResource.name} 
          />
        )}
        <SummaryRow 
          icon="calendar"
          label={t('booking.date', 'Date')} 
          value={selectedDate} 
        />
        <SummaryRow 
          icon="clock"
          label={t('booking.time', 'Time')} 
          value={selectedSlot?.displayTime} 
        />
        <SummaryRow 
          icon="timer"
          label={t('booking.duration', 'Duration')} 
          value={`${selectedService?.duration} ${t('common.minutes', 'min')}`} 
        />
        {selectedService?.depositAmount && (
          <SummaryRow 
            icon="credit-card"
            label={t('booking.deposit', 'Deposit')} 
            value={formatPrice(selectedService.depositAmount)}
            highlight 
          />
        )}
      </div>

      {/* Asaas: Use buttonField props or fallback to default */}
      {ctaButton?.label ? (
        <AsaasButton
          {...resolveButtonFieldProps(ctaButton)}
          className="w-full"
          size="lg"
          onClick={onConfirm}
        />
      ) : (
        <AsaasButton
          variant="primary"
          size="lg"
          className="w-full"
          onClick={onConfirm}
        >
          {t('booking.proceedToPayment', 'Proceed to Payment')}
        </AsaasButton>
      )}
    </div>
  )
}

// Summary Row with Asaas Icon
function SummaryRow({ 
  icon,
  label, 
  value, 
  highlight 
}: { 
  icon: string
  label: string
  value?: string
  highlight?: boolean 
}) {
  return (
    <div className="flex justify-between items-center py-2 border-b border-border last:border-0">
      <span className="flex items-center gap-2 text-muted-foreground">
        <AsaasIcon name={icon} size={16} />
        {label}
      </span>
      <span className={cn(
        'font-medium',
        // Asaas: Semantic token for primary color
        highlight ? 'text-primary' : 'text-foreground'
      )}>
        {value}
      </span>
    </div>
  )
}
```

## Add Custom Translations

Update `src/i18n/userLocales.ts`:

```typescript
export const customLocales = {
  en: {
    clinic: {
      bookWithDoctor: 'Book Appointment',
      meetOurTeam: 'Meet Our Team',
    },
    booking: {
      service: 'Service',
      dateTime: 'Date & Time',
      confirm: 'Confirm',
      selectService: 'Select a Service',
      selectDateTime: 'Select Date & Time',
      selectedService: 'Selected',
      selectDoctor: 'Select Doctor',
      selectDate: 'Select Date',
      availableSlots: 'Available Times',
      noSlots: 'No available slots for this date',
      confirmBooking: 'Confirm Booking',
      date: 'Date',
      time: 'Time',
      duration: 'Duration',
      deposit: 'Deposit',
      doctor: 'Doctor',
      proceedToPayment: 'Proceed to Payment',
    },
    common: {
      minutes: 'min',
      loading: 'Loading...',
    },
  },
  ar: {
    clinic: {
      bookWithDoctor: 'احجز موعداً',
      meetOurTeam: 'تعرف على فريقنا',
    },
    booking: {
      service: 'الخدمة',
      dateTime: 'التاريخ والوقت',
      confirm: 'تأكيد',
      selectService: 'اختر الخدمة',
      selectDateTime: 'اختر التاريخ والوقت',
      selectedService: 'تم اختيار',
      selectDoctor: 'اختر الطبيب',
      selectDate: 'اختر التاريخ',
      availableSlots: 'الأوقات المتاحة',
      noSlots: 'لا توجد مواعيد متاحة في هذا التاريخ',
      confirmBooking: 'تأكيد الحجز',
      date: 'التاريخ',
      time: 'الوقت',
      duration: 'المدة',
      deposit: 'العربون',
      doctor: 'الطبيب',
      proceedToPayment: 'المتابعة للدفع',
    },
    common: {
      minutes: 'دقيقة',
      loading: 'جاري التحميل...',
    },
  },
  it: {
    clinic: {
      bookWithDoctor: 'Prenota Appuntamento',
      meetOurTeam: 'Conosci il Nostro Team',
    },
    booking: {
      service: 'Servizio',
      dateTime: 'Data e Ora',
      confirm: 'Conferma',
      selectService: 'Seleziona un Servizio',
      selectDateTime: 'Seleziona Data e Ora',
      selectedService: 'Selezionato',
      selectDoctor: 'Seleziona Medico',
      selectDate: 'Seleziona Data',
      availableSlots: 'Orari Disponibili',
      noSlots: 'Nessun orario disponibile per questa data',
      confirmBooking: 'Conferma Prenotazione',
      date: 'Data',
      time: 'Ora',
      duration: 'Durata',
      deposit: 'Deposito',
      doctor: 'Medico',
      proceedToPayment: 'Procedi al Pagamento',
    },
    common: {
      minutes: 'min',
      loading: 'Caricamento...',
    },
  },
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
      // Register custom translations
      localization: {
        customLocales: () => import('./i18n/userLocales').then(m => m.customLocales),
      },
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
3. Add **Clinic Booking Card** block
4. Configure:
   - **Eyebrow**: "APPOINTMENTS"
   - **Heading**: "Book Your Appointment"
   - **Subheading**: "Select a service and choose your preferred time"
   - **Header Image**: Upload a clinic banner
   - **Featured Services**: Select popular services
   - **Show Pricing**: ✓
   - **Alternate Background**: ✓
5. Save

## Translate the Block

Switch to Arabic:
- **Eyebrow**: "المواعيد"
- **Heading**: "احجز موعدك"
- **Subheading**: "اختر الخدمة والوقت المناسب"

Switch to Italian:
- **Eyebrow**: "APPUNTAMENTI"
- **Heading**: "Prenota il Tuo Appuntamento"
- **Subheading**: "Seleziona un servizio e scegli l'orario preferito"

## Test Asaas Features

### 1. Theme Support
1. Toggle dark mode
2. Verify:
   - ✅ Background adapts (bg-surface/bg-card)
   - ✅ Text colors change (text-foreground, text-muted-foreground)
   - ✅ Primary color applies to icons and selected states

### 2. RTL Support
1. Switch to Arabic
2. Verify:
   - ✅ Text aligns right
   - ✅ Step indicators flow right-to-left
   - ✅ Back arrows point correctly

### 3. Frontend Editor
1. Log in as admin
2. Visit the booking page
3. Click the edit toolbar
4. Click on heading → Edit inline
5. Click on header image → Replace image
6. Changes save automatically

### 4. Translations
1. Switch languages using the language switcher
2. Verify:
   - ✅ Eyebrow/heading/subheading translate
   - ✅ Step labels translate
   - ✅ All button text translates
   - ✅ Time slot labels format for locale

## Asaas Features Used

| Feature | Usage |
|---------|-------|
| `editableImageField` | Header image with Frontend Editor |
| `buttonField` | CTA button with link, icon, styling |
| `iconField` | Custom step indicator icons |
| `commonBlockFields` | Background toggle, section header |
| `useLocale()` | RTL direction, translations, locale |
| `useTheme()` | Dark mode detection |
| `useCurrency()` | Price formatting |
| `useAsaas()` | Site URLs |
| `useBookingFlow()` | Booking state management |
| `useFrontendEdit()` | Edit mode detection |
| `EditableText` | Inline text editing |
| `EditableImage` | Inline image editing |
| `AsaasButton` | Theme-aware buttons |
| `AsaasIcon` | Lucide icon component |
| `MediaRenderer` | Optimized image rendering |
| `resolveButtonFieldProps` | buttonField → props |
| Semantic tokens | `bg-card`, `text-foreground`, etc. |

## Next Step

Let's create a branded checkout block with the same Asaas patterns.

→ [Part 12: Custom Checkout Block](./12-custom-checkout-block.md)

---

← [Back to Documentation](../README.md)
