'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  MapPin,
  Plus as PlusIcon,
  Pencil,
  Trash2 as Trash2Icon,
  Check as CheckIcon,
  ArrowLeft,
  ArrowRight,
  Building,
  Phone as PhoneIcon,
  Globe as GlobeIcon,
  Loader as LoaderIcon,
  Receipt,
  Truck,
  ShieldCheck,
} from 'lucide-react'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { useSession } from '@/auth/client'
import { AsaasButton, AsaasInput } from '@/ui'
import {
  getUserAddressesAction,
  saveUserAddressAction,
  deleteUserAddressAction,
} from '@/ecommerce/actions/userAddresses.action'
import type { CustomerAddress } from '@/ecommerce/services/userAddresses.service'
import { getCountriesList } from '@/core'
import { CountriesComponent } from '@/form-builder/components/CountriesComponent'
import { cn } from '@/core'

const emptyAddress: CustomerAddress = {
  firstName: '',
  lastName: '',
  company: '',
  phone: '',
  addressLine1: '',
  addressLine2: '',
  city: '',
  state: '',
  postalCode: '',
  country: 'US',
  addressType: 'both',
  isDefault: false,
}

export const UserAddressesClient: React.FC = () => {
  const { t, dir, locale } = useLocale()
  const { data: session, isPending: sessionLoading } = useSession()
  const isRtl = dir === 'rtl'
  const countries = getCountriesList(locale as 'en' | 'ar')

  const [addresses, setAddresses] = useState<CustomerAddress[]>([])
  const [loading, setLoading] = useState(true)
  const [editingAddress, setEditingAddress] = useState<CustomerAddress | null>(null)
  const [isNewModalOpen, setIsNewModalOpen] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const fetchAddresses = async () => {
    setLoading(true)
    try {
      const res = await getUserAddressesAction()
      if (res.success && res.data) {
        setAddresses(res.data.addresses)
      }
    } catch {
      // Fallback
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (session?.user) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      fetchAddresses()
    } else if (!sessionLoading) {
      setLoading(false)
    }
  }, [session?.user, sessionLoading])

  const handleOpenAdd = () => {
    const nameParts = (session?.user?.name || '').trim().split(' ')
    setEditingAddress({
      ...emptyAddress,
      firstName: nameParts[0] || '',
      lastName: nameParts.slice(1).join(' ') || '',
      phone: '',
      isDefault: addresses.length === 0,
    })
    setIsNewModalOpen(true)
    setFeedback(null)
  }

  const handleOpenEdit = (addr: CustomerAddress) => {
    setEditingAddress({ ...addr })
    setIsNewModalOpen(true)
    setFeedback(null)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingAddress) return

    if (
      !editingAddress.firstName.trim() ||
      !editingAddress.addressLine1.trim() ||
      !editingAddress.city.trim() ||
      !editingAddress.phone.trim()
    ) {
      setFeedback({
        type: 'error',
        text:
          t('checkout.fillRequiredAddress') ??
          'Please complete all required fields (First Name, Address, City, Phone).',
      })
      return
    }

    setIsSubmitting(true)
    try {
      const res = await saveUserAddressAction({
        address: editingAddress,
        addressType: editingAddress.addressType || 'both',
        isDefault: editingAddress.isDefault,
      })

      if (res.success) {
        setFeedback({
          type: 'success',
          text: t('account.addressSavedSuccess') ?? 'Address saved successfully!',
        })
        setIsNewModalOpen(false)
        setEditingAddress(null)
        await fetchAddresses()
      } else {
        setFeedback({
          type: 'error',
          text: res.error || 'Failed to save address.',
        })
      }
    } catch (err: any) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Error occurred while saving address.',
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDelete = async (addrId: string) => {
    if (
      !window.confirm(
        t('account.deleteAddressConfirm') ?? 'Are you sure you want to delete this address?',
      )
    ) {
      return
    }

    try {
      const res = await deleteUserAddressAction({ addressId: addrId })
      if (res.success) {
        setAddresses((prev) => prev.filter((a) => a.id !== addrId))
        setFeedback({
          type: 'success',
          text: t('account.addressDeletedSuccess') ?? 'Address deleted successfully.',
        })
      } else {
        setFeedback({
          type: 'error',
          text: res.error || 'Failed to delete address.',
        })
      }
    } catch (err: any) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Failed to delete address.',
      })
    }
  }

  if (sessionLoading || loading) {
    return (
      <div
        className="min-h-[60vh] flex items-center justify-center bg-background px-4 py-12"
        dir={dir}
      >
        <div className="flex items-center gap-3 text-sm font-semibold text-muted-foreground">
          <LoaderIcon className="size-6 animate-spin text-primary" />
          <span>
            {t('account.loadingAddresses') ??
              (locale === 'ar' ? 'جاري تحميل إعدادات العنوان...' : 'Loading address settings…')}
          </span>
        </div>
      </div>
    )
  }

  if (!session?.user) {
    return (
      <div
        className="min-h-[60vh] flex items-center justify-center bg-background px-4 py-12"
        dir={dir}
      >
        <div className="w-full max-w-md rounded-3xl border border-border/70 bg-card p-8 shadow-sm text-center flex flex-col items-center gap-5">
          <div
            className="flex size-16 items-center justify-center rounded-2xl"
            style={{ backgroundColor: 'color-mix(in oklch, var(--primary) 15%, transparent)' }}
          >
            <MapPin className="size-8 text-primary" />
          </div>
          <div>
            <h1 className="text-xl font-heading font-extrabold text-foreground">
              {t('auth.notLoggedIn')}
            </h1>
            <p className="mt-1.5 text-xs text-muted-foreground">
              {t('account.pleaseSignIn') ?? 'Please sign in to manage your addresses.'}
            </p>
          </div>
          <AsaasButton
            href="/login"
            variant="primary"
            size="medium"
            label={t('auth.signIn') ?? 'Sign In'}
            className="w-full justify-center"
            dir={dir}
          />
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background py-10 sm:py-16" dir={dir}>
      <div className="container mx-auto max-w-5xl px-4 sm:px-6">
        {/* Back Link */}
        <Link
          href="/my-account"
          className="inline-flex items-center gap-2 text-xs font-bold text-muted-foreground hover:text-foreground transition-colors mb-6"
        >
          {isRtl ? <ArrowRight className="size-4" /> : <ArrowLeft className="size-4" />}
          <span>{t('account.title') ?? 'Back to Account Dashboard'}</span>
        </Link>

        {/* ── Page Header Card ──────────────────────────────────────── */}
        <div className="relative overflow-hidden rounded-3xl border border-border/80 bg-card p-6 sm:p-8 mb-8 shadow-sm">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 relative z-10">
            <div className="flex items-center gap-4">
              <div
                className="flex size-14 items-center justify-center rounded-2xl shadow-sm shrink-0"
                style={{ backgroundColor: 'color-mix(in oklch, var(--primary) 15%, transparent)' }}
              >
                <MapPin className="size-7 text-primary" />
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-heading font-extrabold text-foreground tracking-tight">
                  {t('account.addresses') ?? 'Saved Addresses'}
                </h1>
                <p className="text-xs sm:text-sm text-muted-foreground mt-1">
                  {t('account.manageAddressesDesc') ??
                    'Manage your default billing and delivery addresses for quick checkout.'}
                </p>
              </div>
            </div>

            <AsaasButton
              onClick={handleOpenAdd}
              variant="primary"
              size="medium"
              label={t('account.addNewAddress') ?? 'Add New Address'}
              icon={<PlusIcon className="size-4" />}
              iconPosition="left"
              dir={dir}
            />
          </div>
        </div>

        {/* ── Notification Feedback Banner ──────────────────────────── */}
        {feedback && (
          <div
            className={cn(
              'mb-6 rounded-2xl border px-4 py-3 text-xs font-bold transition-all',
              feedback.type === 'success'
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                : 'border-destructive/30 bg-destructive/10 text-destructive',
            )}
          >
            {feedback.text}
          </div>
        )}

        {/* ── Addresses Grid ────────────────────────────────────────── */}
        {addresses.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-border/80 bg-card p-12 text-center flex flex-col items-center gap-4">
            <div className="flex size-16 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
              <MapPin className="size-8" />
            </div>
            <div>
              <h3 className="font-heading font-bold text-base text-foreground">
                {t('account.noAddressesYet') ?? 'No saved addresses found'}
              </h3>
              <p className="text-xs text-muted-foreground mt-1 max-w-sm">
                {t('account.noAddressesYet') ??
                  'Add your delivery and billing addresses for one-click checkout on your next orders.'}
              </p>
            </div>
            <AsaasButton
              onClick={handleOpenAdd}
              variant="primary"
              size="small"
              label={t('account.addNewAddress') ?? 'Add Address'}
              icon={<PlusIcon className="size-3.5" />}
              dir={dir}
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {addresses.map((addr) => {
              const fullName =
                [addr.firstName, addr.lastName].filter(Boolean).join(' ') ||
                (locale === 'ar' ? 'المستلم' : 'Recipient')
              return (
                <div
                  key={addr.id}
                  className="rounded-3xl border border-border/80 bg-card p-6 shadow-sm flex flex-col justify-between gap-5 transition-all hover:border-primary/40 hover:shadow-md"
                >
                  <div className="flex flex-col gap-3">
                    {/* Badge Row */}
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5">
                        {addr.addressType === 'both' ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-bold text-primary">
                            <Receipt className="size-3" />
                            {t('account.usageBoth') ?? 'Billing & Shipping'}
                          </span>
                        ) : addr.addressType === 'billing' ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-bold text-primary">
                            <Receipt className="size-3" />
                            {t('account.usageBilling') ?? 'Billing Only'}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-bold text-foreground border border-border/60">
                            <Truck className="size-3 text-primary" />
                            {t('account.usageShipping') ?? 'Shipping Only'}
                          </span>
                        )}

                        {addr.isDefault && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 px-2.5 py-0.5 text-[10px] font-extrabold uppercase">
                            <CheckIcon className="size-3 stroke-[3]" />
                            {t('checkout.defaultBillingBadge') ?? 'Default'}
                          </span>
                        )}
                      </div>

                      <span className="text-xs font-bold text-muted-foreground">
                        {addr.title || (locale === 'ar' ? 'عنوان محفوظ' : 'Saved Address')}
                      </span>
                    </div>

                    {/* Address Body */}
                    <div>
                      <p className="font-heading font-extrabold text-base text-foreground">
                        {fullName}
                        {addr.company ? ` • ${addr.company}` : ''}
                      </p>
                      <p className="text-xs text-muted-foreground leading-relaxed mt-1.5">
                        {addr.addressLine1}
                        {addr.addressLine2 ? `, ${addr.addressLine2}` : ''}
                        <br />
                        {[addr.city, addr.state, addr.postalCode].filter(Boolean).join(', ')}
                        <br />
                        <span className="font-semibold text-foreground">{addr.country}</span>
                      </p>
                    </div>

                    {addr.phone && (
                      <div className="flex items-center gap-2 text-xs font-semibold text-foreground pt-2 border-t border-border/40">
                        <PhoneIcon className="size-3.5 text-primary" />
                        <span>{addr.phone}</span>
                      </div>
                    )}
                  </div>

                  {/* Actions Row */}
                  <div className="flex items-center justify-end gap-2 pt-3 border-t border-border/40">
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(addr)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-bold text-foreground hover:border-primary hover:text-primary transition-colors"
                    >
                      <Pencil className="size-3.5" />
                      <span>{t('account.editAddress') ?? 'Edit'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => addr.id && handleDelete(addr.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-destructive/20 bg-destructive/5 px-3 py-1.5 text-xs font-bold text-destructive hover:bg-destructive/10 transition-colors"
                    >
                      <Trash2Icon className="size-3.5" />
                      <span>{t('account.deleteAddress') ?? 'Delete'}</span>
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* ── MODAL / INLINE FORM FOR ADD / EDIT ─────────────────────── */}
        {isNewModalOpen && editingAddress && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto">
            <div className="w-full max-w-lg rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-2xl animate-in fade-in zoom-in-95 duration-200 my-8">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <div className="flex size-10 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                    <MapPin className="size-5" />
                  </div>
                  <div>
                    <h3 className="font-heading font-extrabold text-lg text-foreground">
                      {editingAddress.id
                        ? (t('account.editAddress') ?? 'Edit Address')
                        : (t('account.addNewAddress') ?? 'Add New Address')}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      {t('account.manageAddressesDesc') ?? 'Set address details and usage.'}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setIsNewModalOpen(false)
                    setEditingAddress(null)
                  }}
                  className="rounded-full p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleSave} className="flex flex-col gap-4">
                {/* Title & Usage */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-bold text-foreground">Address Label</label>
                    <AsaasInput
                      type="text"
                      value={editingAddress.title || ''}
                      onChange={(e) =>
                        setEditingAddress((p) => (p ? { ...p, title: e.target.value } : null))
                      }
                      placeholder="e.g. Home, Office, HQ"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-bold text-foreground">
                      {t('account.addressUsage') ?? 'Address Usage'}
                    </label>
                    <select
                      value={editingAddress.addressType || 'both'}
                      onChange={(e) =>
                        setEditingAddress((p) =>
                          p ? { ...p, addressType: e.target.value as any } : null,
                        )
                      }
                      className="h-8 rounded-lg border border-border bg-background px-2.5 text-xs sm:text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                    >
                      <option value="both">{t('account.usageBoth') ?? 'Billing & Shipping'}</option>
                      <option value="billing">{t('account.usageBilling') ?? 'Billing Only'}</option>
                      <option value="shipping">
                        {t('account.usageShipping') ?? 'Shipping Only'}
                      </option>
                    </select>
                  </div>
                </div>

                {/* Names */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-bold text-foreground">
                      {t('checkout.firstName') ?? 'First Name'} *
                    </label>
                    <AsaasInput
                      type="text"
                      required
                      value={editingAddress.firstName}
                      onChange={(e) =>
                        setEditingAddress((p) => (p ? { ...p, firstName: e.target.value } : null))
                      }
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-bold text-foreground">
                      {t('checkout.lastName') ?? 'Last Name'}
                    </label>
                    <AsaasInput
                      type="text"
                      value={editingAddress.lastName}
                      onChange={(e) =>
                        setEditingAddress((p) => (p ? { ...p, lastName: e.target.value } : null))
                      }
                    />
                  </div>
                </div>

                {/* Phone & Company */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-bold text-foreground">
                      {t('checkout.phone') ?? 'Phone Number'} *
                    </label>
                    <AsaasInput
                      type="tel"
                      required
                      value={editingAddress.phone}
                      onChange={(e) =>
                        setEditingAddress((p) => (p ? { ...p, phone: e.target.value } : null))
                      }
                      placeholder="+1 555 123 4567"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-bold text-foreground">
                      {t('checkout.company') ?? 'Company (Optional)'}
                    </label>
                    <AsaasInput
                      type="text"
                      value={editingAddress.company || ''}
                      onChange={(e) =>
                        setEditingAddress((p) => (p ? { ...p, company: e.target.value } : null))
                      }
                    />
                  </div>
                </div>

                {/* Address Lines */}
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-foreground">
                    {t('checkout.addressLine1') ?? 'Street Address'} *
                  </label>
                  <AsaasInput
                    type="text"
                    required
                    value={editingAddress.addressLine1}
                    onChange={(e) =>
                      setEditingAddress((p) => (p ? { ...p, addressLine1: e.target.value } : null))
                    }
                    placeholder="123 Main St, Apt 4B"
                  />
                </div>

                {/* City, State, Postal */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-bold text-foreground">
                      {t('checkout.city') ?? 'City'} *
                    </label>
                    <AsaasInput
                      type="text"
                      required
                      value={editingAddress.city}
                      onChange={(e) =>
                        setEditingAddress((p) => (p ? { ...p, city: e.target.value } : null))
                      }
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-bold text-foreground">
                      {t('checkout.state') ?? 'State'}
                    </label>
                    <AsaasInput
                      type="text"
                      value={editingAddress.state || ''}
                      onChange={(e) =>
                        setEditingAddress((p) => (p ? { ...p, state: e.target.value } : null))
                      }
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-bold text-foreground">
                      {t('checkout.postalCode') ?? 'ZIP'}
                    </label>
                    <AsaasInput
                      type="text"
                      value={editingAddress.postalCode}
                      onChange={(e) =>
                        setEditingAddress((p) => (p ? { ...p, postalCode: e.target.value } : null))
                      }
                    />
                  </div>
                </div>

                {/* Country */}
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-foreground flex items-center gap-1">
                    <GlobeIcon className="size-3.5 text-primary" />
                    {t('checkout.country') ?? 'Country'}
                  </label>
                  <CountriesComponent
                    value={editingAddress.country}
                    onSelect={(country) => {
                      const code = country.flagCode
                        ? country.flagCode.toUpperCase()
                        : country.value.toUpperCase()
                      setEditingAddress((p) => (p ? { ...p, country: code } : null))
                    }}
                    showFlag
                    showCurrency
                  />
                </div>

                {/* Default checkbox */}
                <div className="flex items-center gap-2 pt-2">
                  <input
                    type="checkbox"
                    id="modal-is-default"
                    checked={editingAddress.isDefault}
                    onChange={(e) =>
                      setEditingAddress((p) => (p ? { ...p, isDefault: e.target.checked } : null))
                    }
                    className="size-4 rounded border border-border accent-primary focus:ring-2 focus:ring-primary/20 cursor-pointer"
                  />
                  <label
                    htmlFor="modal-is-default"
                    className="text-xs font-semibold text-foreground cursor-pointer select-none"
                  >
                    {t('account.setAsDefault') ?? 'Set as default address'}
                  </label>
                </div>

                {/* Form Buttons */}
                <div className="flex items-center justify-end gap-3 pt-4 border-t border-border">
                  <button
                    type="button"
                    onClick={() => {
                      setIsNewModalOpen(false)
                      setEditingAddress(null)
                    }}
                    className="rounded-xl px-4 py-2 text-xs font-bold text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                  >
                    {t('account.cancel') ?? 'Cancel'}
                  </button>

                  <AsaasButton
                    type="submit"
                    variant="primary"
                    size="medium"
                    label={
                      isSubmitting
                        ? locale === 'ar'
                          ? 'جاري الحفظ...'
                          : 'Saving…'
                        : (t('account.saveChanges') ?? 'Save Address')
                    }
                    disabled={isSubmitting}
                    dir={dir}
                  />
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default UserAddressesClient
