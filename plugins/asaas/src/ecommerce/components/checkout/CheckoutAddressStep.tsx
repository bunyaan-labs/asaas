'use client'

import React, { useEffect, useState } from 'react'
import {
  MapPin,
  Truck,
  Receipt,
  Check as CheckIcon,
  Pencil,
  User as UserIcon,
  Mail as MailIcon,
  Phone as PhoneIcon,
  Building as BuildingIcon,
  Globe as GlobeIcon,
  Loader as LoaderIcon,
  ShieldCheck,
  Plus as PlusIcon,
} from 'lucide-react'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { useAppSettings } from '@/essentials/providers/AppSettings.provider'
import { useSession } from '@/auth/client'
import { Checkbox, AsaasButton, AsaasInput } from '@/ui'
import { getUserAddressesAction } from '@/ecommerce/actions/userAddresses.action'
import type { CustomerAddress } from '@/ecommerce/services/userAddresses.service'
import { getCountriesList, getCountryByCode } from '@/core'
import { CountriesComponent } from '@/form-builder/components/CountriesComponent'
import { cn } from '@/core'
import { toast } from 'sonner'

export interface ConfirmedAddressData {
  billingAddress: CustomerAddress
  shippingAddress: CustomerAddress
  sameAsBilling: boolean
  saveToAccount: boolean
}

interface CheckoutAddressStepProps {
  onAddressesConfirmed: (data: ConfirmedAddressData) => void
  onCountryChange?: (countryCode: string) => void
  disabled?: boolean
  defaultCountry?: string
}

const createEmptyAddress = (countryCode: string): CustomerAddress => ({
  firstName: '',
  lastName: '',
  company: '',
  phone: '',
  addressLine1: '',
  addressLine2: '',
  city: '',
  state: '',
  postalCode: '',
  country: countryCode,
  addressType: 'both',
  isDefault: true,
})

export const CheckoutAddressStep: React.FC<CheckoutAddressStepProps> = ({
  onAddressesConfirmed,
  onCountryChange,
  disabled = false,
  defaultCountry,
}) => {
  const { t, dir, locale } = useLocale()
  const { settings } = useAppSettings()
  const { data: session } = useSession()
  const isRtl = dir === 'rtl'
  const countries = getCountriesList(locale as 'en' | 'ar')

  const resolvedDefaultCountryCode = React.useMemo(() => {
    const raw = defaultCountry || settings?.defaultCountry || 'united_kingdom'
    const matched = getCountryByCode(raw)
    return matched?.flagCode ? matched.flagCode.toUpperCase() : 'GB'
  }, [defaultCountry, settings?.defaultCountry])

  const [loading, setLoading] = useState<boolean>(() => Boolean(session?.user))
  const [hasSavedAddresses, setHasSavedAddresses] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const [isConfirmed, setIsConfirmed] = useState(false)
  const [sameAsBilling, setSameAsBilling] = useState(true)
  const [saveToAccount, setSaveToAccount] = useState(true)
  const [validationError, setValidationError] = useState<string | null>(null)

  // Address forms state
  const [billing, setBilling] = useState<CustomerAddress>(() =>
    createEmptyAddress(resolvedDefaultCountryCode),
  )
  const [shipping, setShipping] = useState<CustomerAddress>(() =>
    createEmptyAddress(resolvedDefaultCountryCode),
  )

  // Load saved user addresses from account
  useEffect(() => {
    let active = true

    async function loadAddresses() {
      if (!session?.user) {
        setHasSavedAddresses(false)
        setIsEditing(true)
        onCountryChange?.(resolvedDefaultCountryCode)
        setLoading(false)
        return
      }

      setLoading(true)
      try {
        const res = await getUserAddressesAction()
        if (!active) return

        if (res.success && res.data) {
          const { billingAddress, shippingAddress, userProfile } = res.data

          if (billingAddress || shippingAddress) {
            setHasSavedAddresses(true)
            setIsEditing(false)

            const fallbackAddr = createEmptyAddress(resolvedDefaultCountryCode)
            const b = billingAddress || shippingAddress || fallbackAddr
            const s = shippingAddress || billingAddress || fallbackAddr

            setBilling({
              ...b,
              email: b.email || userProfile?.email || session?.user?.email || '',
            })
            setShipping({
              ...s,
              email: s.email || userProfile?.email || session?.user?.email || '',
            })

            const isSame =
              b.addressLine1 === s.addressLine1 &&
              b.city === s.city &&
              b.country === s.country &&
              b.phone === s.phone

            setSameAsBilling(isSame)
            const targetCountry = isSame
              ? (b.country || resolvedDefaultCountryCode)
              : (s.country || b.country || resolvedDefaultCountryCode)
            onCountryChange?.(targetCountry)
          } else {
            // No saved addresses in addresses collection, prefill from profile/session
            setHasSavedAddresses(false)
            setIsEditing(true)

            const fullName = userProfile?.name || session?.user?.name || ''
            const nameParts = fullName.trim().split(' ')
            const firstName = nameParts[0] || ''
            const lastName = nameParts.slice(1).join(' ') || ''

            const initialCountry = userProfile?.country || resolvedDefaultCountryCode
            const initial: CustomerAddress = {
              ...createEmptyAddress(resolvedDefaultCountryCode),
              firstName,
              lastName,
              email: userProfile?.email || session?.user?.email || '',
              phone: userProfile?.phone || '',
              city: userProfile?.city || '',
              country: initialCountry,
            }

            setBilling(initial)
            setShipping(initial)
            onCountryChange?.(initialCountry)
          }
        } else {
          // Guest user or error
          setHasSavedAddresses(false)
          setIsEditing(true)
          if (session?.user) {
            const nameParts = (session.user.name || '').trim().split(' ')
            setBilling((prev) => ({
              ...prev,
              firstName: nameParts[0] || '',
              lastName: nameParts.slice(1).join(' ') || '',
              email: session?.user?.email || '',
              country: prev.country || resolvedDefaultCountryCode,
            }))
            setShipping((prev) => ({
              ...prev,
              firstName: nameParts[0] || '',
              lastName: nameParts.slice(1).join(' ') || '',
              email: session?.user?.email || '',
              country: prev.country || resolvedDefaultCountryCode,
            }))
          } else {
            setBilling(createEmptyAddress(resolvedDefaultCountryCode))
            setShipping(createEmptyAddress(resolvedDefaultCountryCode))
          }
          onCountryChange?.(resolvedDefaultCountryCode)
        }
      } catch {
        setHasSavedAddresses(false)
        setIsEditing(true)
        onCountryChange?.(resolvedDefaultCountryCode)
      } finally {
        if (active) setLoading(false)
      }
    }

    loadAddresses()

    return () => {
      active = false
    }
  }, [session?.user, resolvedDefaultCountryCode])

  // Sync unconfirmed address country when store settings defaultCountry resolves
  useEffect(() => {
    if (!hasSavedAddresses && !isConfirmed) {
      setBilling((prev) => {
        if (!prev.country || prev.country === 'US') {
          return { ...prev, country: resolvedDefaultCountryCode }
        }
        return prev
      })
      setShipping((prev) => {
        if (!prev.country || prev.country === 'US') {
          return { ...prev, country: resolvedDefaultCountryCode }
        }
        return prev
      })
      onCountryChange?.(resolvedDefaultCountryCode)
    }
  }, [resolvedDefaultCountryCode, hasSavedAddresses, isConfirmed])

  // Handle toggle same as billing
  const handleToggleSameAsBilling = (checked: boolean) => {
    setSameAsBilling(checked)
    if (checked) {
      setShipping({
        ...billing,
        addressType: 'shipping',
      })
      onCountryChange?.(billing.country)
    } else {
      onCountryChange?.(shipping.country)
    }
  }

  // Handle Billing field change
  const handleBillingChange = (field: keyof CustomerAddress, value: any) => {
    setBilling((prev) => {
      const updated = { ...prev, [field]: value }
      if (sameAsBilling) {
        setShipping({ ...updated, addressType: 'shipping' })
        if (field === 'country') {
          onCountryChange?.(value)
        }
      }
      return updated
    })
    if (validationError) setValidationError(null)
  }

  // Handle Shipping field change
  const handleShippingChange = (field: keyof CustomerAddress, value: any) => {
    setShipping((prev) => {
      const updated = { ...prev, [field]: value }
      if (field === 'country') {
        onCountryChange?.(value)
      }
      return updated
    })
    if (validationError) setValidationError(null)
  }

  // Confirm addresses
  const handleConfirm = () => {
    // Validate email
    const emailToValidate = billing.email?.trim() || session?.user?.email || ''
    if (!emailToValidate || !emailToValidate.includes('@')) {
      const err =
        t('checkout.validEmailRequired') ??
        'A valid email address is required to place your order.'
      setValidationError(err)
      toast.error(err)
      return
    }

    // Validate required billing fields
    if (
      !billing.firstName.trim() ||
      !billing.addressLine1.trim() ||
      !billing.city.trim() ||
      !billing.phone.trim()
    ) {
      const err =
        t('checkout.fillRequiredAddress') ??
        'Please complete all required fields (First Name, Street Address, City, Phone Number).'
      setValidationError(err)
      toast.error(err)
      return
    }

    // Validate shipping if different
    if (!sameAsBilling) {
      if (
        !shipping.firstName.trim() ||
        !shipping.addressLine1.trim() ||
        !shipping.city.trim() ||
        !shipping.phone.trim()
      ) {
        const err =
          t('checkout.fillRequiredAddress') ??
          'Please complete all required shipping fields (First Name, Street Address, City, Phone Number).'
        setValidationError(err)
        toast.error(err)
        return
      }
    }

    const finalShipping = sameAsBilling
      ? { ...billing, email: emailToValidate, addressType: 'both' as const }
      : { ...shipping, email: emailToValidate }

    setValidationError(null)
    setIsConfirmed(true)
    setIsEditing(false)

    onCountryChange?.(finalShipping.country)

    onAddressesConfirmed({
      billingAddress: { ...billing, email: emailToValidate },
      shippingAddress: finalShipping,
      sameAsBilling,
      saveToAccount: Boolean(session?.user && saveToAccount),
    })

    toast.success(
      dir === 'rtl' ? 'تم تأكيد العنوان بنجاح' : 'Address details confirmed successfully',
    )

    // Smoothly scroll to the next step (Delivery Method or Payment)
    if (typeof window !== 'undefined') {
      setTimeout(() => {
        const nextStepEl =
          document.getElementById('checkout-delivery-step') ||
          document.getElementById('checkout-payment-methods')
        if (nextStepEl) {
          nextStepEl.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }
      }, 100)
    }
  }

  if (loading) {
    return (
      <div className="mb-8 rounded-3xl border border-border/70 bg-card p-6 shadow-sm flex items-center justify-center gap-3 text-muted-foreground text-sm">
        <LoaderIcon className="size-5 animate-spin text-primary" />
        <span>Loading address details…</span>
      </div>
    )
  }

  return (
    <section className="mb-8 flex flex-col gap-5" dir={dir}>
      {/* ── Section Title ─────────────────────────────────────────── */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div
            className="flex size-10 items-center justify-center rounded-2xl shadow-sm"
            style={{ backgroundColor: 'color-mix(in oklch, var(--primary) 12%, transparent)' }}
          >
            <MapPin className="size-5 text-primary" />
          </div>
          <div>
            <h2 className="font-heading font-extrabold text-lg sm:text-xl text-foreground">
              {t('checkout.shippingAndBilling') ?? 'Shipping & Billing Details'}
            </h2>
            <p className="text-xs text-muted-foreground">
              {t('checkout.shippingAndBillingDesc') ??
                'Confirm your address information before proceeding to payment.'}
            </p>
          </div>
        </div>

        {isConfirmed && !isEditing && (
          <button
            type="button"
            onClick={() => {
              setIsEditing(true)
              setIsConfirmed(false)
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-bold text-primary hover:bg-muted/50 transition-colors shadow-sm"
          >
            <Pencil className="size-3.5" />
            <span>{t('checkout.editAddresses') ?? 'Edit Addresses'}</span>
          </button>
        )}
      </div>

      {/* ── MODE 1: Saved Addresses Summary (Review & Confirm) ───── */}
      {!isEditing && (hasSavedAddresses || isConfirmed) ? (
        <div className="rounded-3xl border border-border/80 bg-card p-6 shadow-sm flex flex-col gap-6">
          {/* Header notification */}
          <div className="flex items-center gap-2.5 rounded-2xl bg-primary/5 border border-primary/15 px-4 py-3 text-xs font-semibold text-foreground">
            <ShieldCheck className="size-4 text-primary shrink-0" />
            <span>
              {hasSavedAddresses && !isConfirmed
                ? (t('checkout.savedAddressesFound') ??
                  'We retrieved your saved addresses from your account. Please review and confirm.')
                : (t('checkout.addressConfirmedNotice') ??
                  (dir === 'rtl'
                    ? 'تم تأكيد عناوين الفوترة والشحن بنجاح.'
                    : 'Billing and shipping address details have been confirmed.'))}
            </span>
          </div>

          {/* Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Billing Address Card */}
            <div className="rounded-2xl border border-border/70 bg-background/60 p-4 flex flex-col gap-2 relative">
              <div className="flex items-center justify-between mb-1">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-bold text-primary">
                  <Receipt className="size-3" />
                  {t('checkout.billingAddress') ?? 'Billing Details'}
                </span>
                {billing.isDefault && (
                  <span className="text-[10px] uppercase font-bold text-muted-foreground">
                    {t('checkout.defaultBillingBadge') ?? 'Default'}
                  </span>
                )}
              </div>

              <p className="font-heading font-bold text-sm text-foreground">
                {[billing.firstName, billing.lastName].filter(Boolean).join(' ') || 'Recipient'}
                {billing.company ? ` (${billing.company})` : ''}
              </p>

              <p className="text-xs text-muted-foreground leading-relaxed">
                {billing.addressLine1}
                {billing.addressLine2 ? `, ${billing.addressLine2}` : ''}
                <br />
                {[billing.city, billing.state, billing.postalCode].filter(Boolean).join(', ')}
                <br />
                {billing.country}
              </p>

              {billing.phone && (
                <p className="text-xs text-foreground font-semibold mt-1 flex items-center gap-1.5">
                  <PhoneIcon className="size-3 text-primary" />
                  {billing.phone}
                </p>
              )}
            </div>

            {/* Shipping Address Card */}
            {(() => {
              const displayShipping = sameAsBilling ? billing : shipping
              return (
                <div className="rounded-2xl border border-border/70 bg-background/60 p-4 flex flex-col gap-2 relative">
                  <div className="flex items-center justify-between mb-1">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-bold text-foreground border border-border/50">
                      <Truck className="size-3 text-primary" />
                      {t('checkout.shippingAddress') ?? 'Shipping Details'}
                    </span>
                    {sameAsBilling && (
                      <span className="text-[10px] font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-full">
                        {t('checkout.sameAsBilling') ?? 'Same as Billing'}
                      </span>
                    )}
                  </div>

                  <p className="font-heading font-bold text-sm text-foreground">
                    {[displayShipping.firstName, displayShipping.lastName].filter(Boolean).join(' ') || 'Recipient'}
                    {displayShipping.company ? ` (${displayShipping.company})` : ''}
                  </p>

                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {displayShipping.addressLine1}
                    {displayShipping.addressLine2 ? `, ${displayShipping.addressLine2}` : ''}
                    <br />
                    {[displayShipping.city, displayShipping.state, displayShipping.postalCode].filter(Boolean).join(', ')}
                    <br />
                    {displayShipping.country}
                  </p>

                  {displayShipping.phone && (
                    <p className="text-xs text-foreground font-semibold mt-1 flex items-center gap-1.5">
                      <PhoneIcon className="size-3 text-primary" />
                      {displayShipping.phone}
                    </p>
                  )}
                </div>
              )
            })()}
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 border-t border-border/60">
            <button
              type="button"
              onClick={() => {
                setIsEditing(true)
                setIsConfirmed(false)
              }}
              className="text-xs font-bold text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1.5"
            >
              <Pencil className="size-3.5" />
              {t('checkout.changeAddress') ?? 'Use Different Address'}
            </button>

            <AsaasButton
              onClick={handleConfirm}
              variant="primary"
              size="medium"
              label={
                isConfirmed
                  ? (t('checkout.addressConfirmed') ?? '✓ Address Confirmed')
                  : (t('checkout.confirmAddressProceed') ?? 'Confirm Address & Proceed to Payment')
              }
              icon={isConfirmed ? <CheckIcon className="size-4 stroke-[3]" /> : undefined}
              className={cn(isConfirmed && 'bg-emerald-600 hover:bg-emerald-700 text-white')}
              dir={dir}
            />
          </div>
        </div>
      ) : (
        /* ── MODE 2: Address Input Form ────────────────────────────── */
        <div className="rounded-3xl border border-border/80 bg-card p-6 sm:p-8 shadow-sm flex flex-col gap-6">
          {/* Validation Error Banner */}
          {validationError && (
            <div className="rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs font-bold text-destructive">
              {validationError}
            </div>
          )}

          {/* ── BILLING ADDRESS SECTION ─────────────────────────────── */}
          <div>
            <div className="flex items-center gap-2 mb-4">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
                <Receipt className="size-3.5" />
                {t('checkout.billingAddress') ?? 'Billing Details'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* First Name */}
              <div className="flex flex-col gap-1.5">
                <label
                  className="text-xs font-bold text-foreground flex items-center gap-1"
                  htmlFor="billing-first-name"
                >
                  <UserIcon className="size-3.5 text-primary" />
                  {t('checkout.firstName') ?? 'First Name'}
                  <span className="text-destructive">*</span>
                </label>
                <AsaasInput
                  id="billing-first-name"
                  type="text"
                  required
                  value={billing.firstName}
                  onChange={(e) => handleBillingChange('firstName', e.target.value)}
                  placeholder="e.g. John"
                />
              </div>

              {/* Last Name */}
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-foreground" htmlFor="billing-last-name">
                  {t('checkout.lastName') ?? 'Last Name'}
                </label>
                <AsaasInput
                  id="billing-last-name"
                  type="text"
                  value={billing.lastName}
                  onChange={(e) => handleBillingChange('lastName', e.target.value)}
                  placeholder="e.g. Doe"
                />
              </div>

              {/* Email Address */}
              <div className="flex flex-col gap-1.5">
                <label
                  className="text-xs font-bold text-foreground flex items-center gap-1"
                  htmlFor="billing-email"
                >
                  <MailIcon className="size-3.5 text-primary" />
                  {t('checkout.email') ?? 'Email Address'}
                  <span className="text-destructive">*</span>
                </label>
                <AsaasInput
                  id="billing-email"
                  type="email"
                  required
                  value={billing.email || ''}
                  onChange={(e) => handleBillingChange('email', e.target.value)}
                  placeholder="e.g. name@example.com"
                />
              </div>

              {/* Phone */}
              <div className="flex flex-col gap-1.5">
                <label
                  className="text-xs font-bold text-foreground flex items-center gap-1"
                  htmlFor="billing-phone"
                >
                  <PhoneIcon className="size-3.5 text-primary" />
                  {t('checkout.phone') ?? 'Phone Number'}
                  <span className="text-destructive">*</span>
                </label>
                <AsaasInput
                  id="billing-phone"
                  type="tel"
                  required
                  value={billing.phone}
                  onChange={(e) => handleBillingChange('phone', e.target.value)}
                  placeholder="e.g. +1 555 123 4567"
                />
              </div>

              {/* Company */}
              <div className="flex flex-col gap-1.5">
                <label
                  className="text-xs font-bold text-foreground flex items-center gap-1"
                  htmlFor="billing-company"
                >
                  <BuildingIcon className="size-3.5 text-muted-foreground" />
                  {t('checkout.company') ?? 'Company (Optional)'}
                </label>
                <AsaasInput
                  id="billing-company"
                  type="text"
                  value={billing.company || ''}
                  onChange={(e) => handleBillingChange('company', e.target.value)}
                  placeholder="e.g. Acme Corp"
                />
              </div>

              {/* Street Address */}
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <label
                  className="text-xs font-bold text-foreground flex items-center gap-1"
                  htmlFor="billing-address1"
                >
                  <MapPin className="size-3.5 text-primary" />
                  {t('checkout.addressLine1') ?? 'Street Address / Building'}
                  <span className="text-destructive">*</span>
                </label>
                <AsaasInput
                  id="billing-address1"
                  type="text"
                  required
                  value={billing.addressLine1}
                  onChange={(e) => handleBillingChange('addressLine1', e.target.value)}
                  placeholder="e.g. 123 Main Street, Suite 400"
                />
              </div>

              {/* Address Line 2 */}
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <label className="text-xs font-bold text-foreground" htmlFor="billing-address2">
                  {t('checkout.addressLine2') ?? 'Apartment, Suite, Unit (Optional)'}
                </label>
                <AsaasInput
                  id="billing-address2"
                  type="text"
                  value={billing.addressLine2 || ''}
                  onChange={(e) => handleBillingChange('addressLine2', e.target.value)}
                  placeholder="e.g. Apt 4B"
                />
              </div>

              {/* City */}
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-foreground" htmlFor="billing-city">
                  {t('checkout.city') ?? 'City'}
                  <span className="text-destructive">*</span>
                </label>
                <AsaasInput
                  id="billing-city"
                  type="text"
                  required
                  value={billing.city}
                  onChange={(e) => handleBillingChange('city', e.target.value)}
                  placeholder="e.g. New York"
                />
              </div>

              {/* State / Province */}
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-foreground" htmlFor="billing-state">
                  {t('checkout.state') ?? 'State / Province'}
                </label>
                <AsaasInput
                  id="billing-state"
                  type="text"
                  value={billing.state || ''}
                  onChange={(e) => handleBillingChange('state', e.target.value)}
                  placeholder="e.g. NY"
                />
              </div>

              {/* Postal Code */}
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-foreground" htmlFor="billing-postal">
                  {t('checkout.postalCode') ?? 'Postal / ZIP Code'}
                </label>
                <AsaasInput
                  id="billing-postal"
                  type="text"
                  value={billing.postalCode}
                  onChange={(e) => handleBillingChange('postalCode', e.target.value)}
                  placeholder="e.g. 10001"
                />
              </div>

              {/* Country */}
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-foreground flex items-center gap-1">
                  <GlobeIcon className="size-3.5 text-primary" />
                  {t('checkout.country') ?? 'Country'}
                </label>
                <CountriesComponent
                  value={billing.country || resolvedDefaultCountryCode}
                  defaultValue={resolvedDefaultCountryCode}
                  onSelect={(country) => {
                    const code = country.flagCode
                      ? country.flagCode.toUpperCase()
                      : country.value.toUpperCase()
                    handleBillingChange('country', code)
                  }}
                  showFlag
                  showCurrency
                />
              </div>
            </div>
          </div>

          {/* ── SAME AS BILLING CHECKBOX (MANDATORY REQUIREMENT) ───── */}
          <div className="rounded-2xl border border-primary/20 bg-primary/[0.03] p-4 transition-all duration-200">
            <div className="flex items-start gap-3">
              <Checkbox
                id="same-as-billing"
                checked={sameAsBilling}
                onCheckedChange={(checked) => handleToggleSameAsBilling(Boolean(checked))}
                className="mt-0.5 border-primary/40 data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground"
              />
              <label
                htmlFor="same-as-billing"
                className="grid gap-1 leading-none cursor-pointer select-none"
              >
                <span className="text-xs sm:text-sm font-bold text-foreground leading-snug">
                  {t('checkout.sameAsBilling') ?? 'Shipping address is same as billing address'}
                </span>
                <span className="text-[11px] text-muted-foreground leading-relaxed font-normal">
                  {sameAsBilling
                    ? (t('checkout.sameAsBillingDesc') ??
                      'Your order will be delivered directly to the billing address specified above.')
                    : (t('checkout.differentShippingDesc') ??
                      'Uncheck if you need this order shipped to a different recipient or location.')}
                </span>
              </label>
            </div>
          </div>

          {/* ── SEPARATE SHIPPING ADDRESS (EXPANDS WHEN UNCHECKED) ──── */}
          {!sameAsBilling && (
            <div className="rounded-2xl border border-border/80 bg-muted/20 p-5 flex flex-col gap-4 animate-in fade-in slide-in-from-top-3 duration-300">
              <div className="flex items-center gap-2 mb-1">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1 text-xs font-bold text-foreground border border-border">
                  <Truck className="size-3.5 text-primary" />
                  {t('checkout.shippingAddress') ?? 'Shipping & Delivery Destination'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Shipping First Name */}
                <div className="flex flex-col gap-1.5">
                  <label
                    className="text-xs font-bold text-foreground flex items-center gap-1"
                    htmlFor="shipping-first-name"
                  >
                    <UserIcon className="size-3.5 text-primary" />
                    {t('checkout.firstName') ?? 'Recipient First Name'}
                    <span className="text-destructive">*</span>
                  </label>
                  <AsaasInput
                    id="shipping-first-name"
                    type="text"
                    required
                    value={shipping.firstName}
                    onChange={(e) => handleShippingChange('firstName', e.target.value)}
                    placeholder="e.g. Jane"
                  />
                </div>

                {/* Shipping Last Name */}
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-foreground" htmlFor="shipping-last-name">
                    {t('checkout.lastName') ?? 'Recipient Last Name'}
                  </label>
                  <AsaasInput
                    id="shipping-last-name"
                    type="text"
                    value={shipping.lastName}
                    onChange={(e) => handleShippingChange('lastName', e.target.value)}
                    placeholder="e.g. Smith"
                  />
                </div>

                {/* Shipping Phone */}
                <div className="flex flex-col gap-1.5">
                  <label
                    className="text-xs font-bold text-foreground flex items-center gap-1"
                    htmlFor="shipping-phone"
                  >
                    <PhoneIcon className="size-3.5 text-primary" />
                    {t('checkout.phone') ?? 'Delivery Phone Number'}
                    <span className="text-destructive">*</span>
                  </label>
                  <AsaasInput
                    id="shipping-phone"
                    type="tel"
                    required
                    value={shipping.phone}
                    onChange={(e) => handleShippingChange('phone', e.target.value)}
                    placeholder="e.g. +1 555 987 6543"
                  />
                </div>

                {/* Shipping Company */}
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-foreground" htmlFor="shipping-company">
                    {t('checkout.company') ?? 'Company / Building (Optional)'}
                  </label>
                  <AsaasInput
                    id="shipping-company"
                    type="text"
                    value={shipping.company || ''}
                    onChange={(e) => handleShippingChange('company', e.target.value)}
                    placeholder="e.g. Office Suite 200"
                  />
                </div>

                {/* Shipping Address 1 */}
                <div className="flex flex-col gap-1.5 sm:col-span-2">
                  <label
                    className="text-xs font-bold text-foreground flex items-center gap-1"
                    htmlFor="shipping-address1"
                  >
                    <MapPin className="size-3.5 text-primary" />
                    {t('checkout.addressLine1') ?? 'Street Delivery Address'}
                    <span className="text-destructive">*</span>
                  </label>
                  <AsaasInput
                    id="shipping-address1"
                    type="text"
                    required
                    value={shipping.addressLine1}
                    onChange={(e) => handleShippingChange('addressLine1', e.target.value)}
                    placeholder="e.g. 456 Delivery Way"
                  />
                </div>

                {/* Shipping City */}
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-foreground" htmlFor="shipping-city">
                    {t('checkout.city') ?? 'City'}
                    <span className="text-destructive">*</span>
                  </label>
                  <AsaasInput
                    id="shipping-city"
                    type="text"
                    required
                    value={shipping.city}
                    onChange={(e) => handleShippingChange('city', e.target.value)}
                    placeholder="e.g. Los Angeles"
                  />
                </div>

                {/* Shipping Postal Code */}
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-foreground" htmlFor="shipping-postal">
                    {t('checkout.postalCode') ?? 'Postal / ZIP Code'}
                  </label>
                  <AsaasInput
                    id="shipping-postal"
                    type="text"
                    value={shipping.postalCode}
                    onChange={(e) => handleShippingChange('postalCode', e.target.value)}
                    placeholder="e.g. 90001"
                  />
                </div>

                {/* Shipping Country */}
                <div className="flex flex-col gap-1.5 sm:col-span-2">
                  <label className="text-xs font-bold text-foreground flex items-center gap-1">
                    <GlobeIcon className="size-3.5 text-primary" />
                    {t('checkout.country') ?? 'Destination Country'}
                  </label>
                  <CountriesComponent
                    value={shipping.country || resolvedDefaultCountryCode}
                    defaultValue={resolvedDefaultCountryCode}
                    onSelect={(country) => {
                      const code = country.flagCode
                        ? country.flagCode.toUpperCase()
                        : country.value.toUpperCase()
                      handleShippingChange('country', code)
                    }}
                    showFlag
                    showCurrency
                  />
                </div>
              </div>
            </div>
          )}

          {/* ── SAVE TO ACCOUNT OPT-IN (FOR LOGGED-IN USERS) ────────── */}
          {session?.user && (
            <div className="flex items-center gap-2.5 pt-1">
              <Checkbox
                id="save-to-account"
                checked={saveToAccount}
                onCheckedChange={(checked) => setSaveToAccount(Boolean(checked))}
                className="border-primary/40 data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground"
              />
              <label
                htmlFor="save-to-account"
                className="text-xs font-semibold text-foreground cursor-pointer select-none"
              >
                {t('checkout.saveAddressToAccount') ??
                  'Save these addresses to my account for faster future checkouts'}
              </label>
            </div>
          )}

          {/* ── CONFIRM BUTTON ─────────────────────────────────────── */}
          <div className="pt-2 flex justify-end">
            <AsaasButton
              onClick={handleConfirm}
              variant="primary"
              size="medium"
              label={
                isConfirmed
                  ? (t('checkout.addressConfirmed') ?? '✓ Address Confirmed')
                  : (t('checkout.confirmAddressProceed') ?? 'Confirm Address & Proceed to Payment')
              }
              icon={<CheckIcon className="size-4 stroke-[3]" />}
              iconPosition="left"
              className={cn(isConfirmed && 'bg-emerald-600 hover:bg-emerald-700 text-white')}
              dir={dir}
            />
          </div>
        </div>
      )}
    </section>
  )
}

export default CheckoutAddressStep
