# Vouchers / Gift Cards Feature — Implementation Plan

## Problem Statement

Add a Vouchers (Gift Cards) feature to the Marketing plugin that allows admins to create redeemable vouchers with fixed monetary values, partial redemption support (balance tracking), optional user assignment, and generic order association. The feature must maintain complete decoupling between Marketing plugin, Asaas plugin, and any eCommerce implementation.

## Requirements Summary

Based on user requirements gathering:

1. **Vouchers Collection** in Marketing plugin with:
   - 8-character cryptographically secure code (auto-generate capability)
   - Fixed amount value (currency-agnostic)
   - Optional start/end dates
   - Optional user assignment (exclusive, non-transferable when assigned)
   - Active boolean
   - Balance tracking (initial value, remaining balance, used status)
   - Generic order association (collection slug + order ID as text fields)

2. **Marketing Settings Global** - Admin option to choose redemption mode:
   - Option A: Coupon OR Voucher (mutually exclusive) — **default**
   - Option B: Both allowed (voucher first, then coupon on remainder)
   - Option C: Both allowed (coupon first, then voucher on remainder)

3. **Admin UI**: Auto-generate button for voucher code field

4. **Asaas Integration**:
   - Checkout: Unified discount code input that validates against both coupons and vouchers
   - My Account: "My Gift Cards" section showing user's vouchers (assigned + redeemed)

5. **Decoupling Requirements**:
   - Marketing plugin provides only collection + APIs (no UI components)
   - Asaas plugin consumes Marketing APIs and provides the UI
   - Marketing plugin has no dependency on Payload eCommerce plugin

## Background Research

### Voucher Code Security (Industry Standard)

- Use cryptographically secure random bytes (`crypto.getRandomValues`)
- Base32-like alphabet excluding ambiguous characters: `ACDEFGHJKLMNPQRSTUVWXYZ23456789` (excludes 0/O, 1/I/L/B/8)
- 8 characters = 32^8 = ~1.1 trillion combinations (brute-force resistant)
- Display format: `XXXX-XXXX` with optional dash for readability
- Stored normalized (uppercase, no dashes)

### Existing Patterns to Follow

- Coupons collection (`plugins/marketing/src/collections/coupons.ts`)
- Coupons service (`plugins/marketing/src/services/coupons.ts`)
- Cookie Consent Global (`plugins/marketing/src/features/cookie-consent/collections/CookieConsent.ts`)
- ClipboardTextField admin component (`plugins/multisites/src/admin/components/ClipboardTextField.tsx`)
- Checkout provider (`plugins/asaas/src/ecommerce/providers/Checkout.provider.tsx`)
- UserDashboard component (`plugins/asaas/src/accounts/components/account/UserDashboard.client.tsx`)

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                        Marketing Plugin                              │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────────┐  │
│  │ Vouchers        │  │ Marketing       │  │ Voucher Service     │  │
│  │ Collection      │  │ Settings Global │  │ (validate/redeem)   │  │
│  └─────────────────┘  └─────────────────┘  └─────────────────────┘  │
│  ┌─────────────────┐  ┌─────────────────────────────────────────┐   │
│  │ VoucherCodeField│  │ REST Endpoints:                         │   │
│  │ (Admin UI)      │  │ POST /api/vouchers/validate             │   │
│  └─────────────────┘  │ POST /api/vouchers/redeem               │   │
│                       │ GET  /api/vouchers/user/:userId         │   │
│                       └─────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼ (consumes via API)
┌─────────────────────────────────────────────────────────────────────┐
│                          Asaas Plugin                                │
│  ┌─────────────────────────────────────────────────────────────┐    │
│  │ CheckoutItemsReview.tsx                                     │    │
│  │ - Unified discount code input                               │    │
│  │ - Validates against coupons API first, then vouchers API    │    │
│  │ - Respects Marketing Settings redemption mode               │    │
│  └─────────────────────────────────────────────────────────────┘    │
│  ┌─────────────────────────────────────────────────────────────┐    │
│  │ MyGiftCards.tsx (new)                                       │    │
│  │ - Lists vouchers assigned to user                           │    │
│  │ - Lists vouchers redeemed by user                           │    │
│  │ - Shows balance, status, expiry                             │    │
│  └─────────────────────────────────────────────────────────────┘    │
│  ┌─────────────────────────────────────────────────────────────┐    │
│  │ UserDashboard.tsx (update)                                  │    │
│  │ - Add "My Gift Cards" tile                                  │    │
│  └─────────────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────────────┘
```

---

## Task Breakdown

### Task 1: Create Vouchers Collection Base Structure

**Objective:** Create the core Vouchers collection following the existing Coupons pattern.

**Files to Create/Modify:**

1. `plugins/marketing/src/collections/vouchers.locales.ts` - Bilingual labels
2. `plugins/marketing/src/collections/vouchers.ts` - Collection definition

**Collection Fields:**

| Field               | Type         | Required | Description                                |
| ------------------- | ------------ | -------- | ------------------------------------------ |
| `code`              | text         | Yes      | 8-char unique code, indexed                |
| `initialValue`      | number       | Yes      | Original gift card value                   |
| `remainingBalance`  | number       | Yes      | Current balance (defaults to initialValue) |
| `isActive`          | checkbox     | No       | Default: true                              |
| `isUsed`            | checkbox     | No       | Auto-set when balance = 0                  |
| `startsAt`          | date         | No       | Optional start date                        |
| `expiresAt`         | date         | No       | Optional expiry date                       |
| `user`              | relationship | No       | Exclusive user assignment                  |
| `redeemedBy`        | relationship | No       | Who actually redeemed                      |
| `orderCollection`   | text         | No       | Generic order collection slug              |
| `orderId`           | text         | No       | Generic order document ID                  |
| `redemptionHistory` | array        | No       | History of partial redemptions             |

---

### Task 2: Create Voucher Code Generation Utility

**Objective:** Implement cryptographically secure voucher code generation.

**File:** `plugins/marketing/src/services/vouchers.ts`

**Functions:**

- `generateVoucherCode()` - Generate secure 8-char code
- `normalizeVoucherCode(code)` - Normalize for storage
- `formatVoucherCodeForDisplay(code)` - Format as XXXX-XXXX

---

### Task 3: Create VoucherCodeField Admin Component

**Objective:** Create a custom Payload admin field component with auto-generate button.

**Files:**

- `plugins/marketing/src/admin/vouchers/VoucherCodeField.tsx`
- `plugins/marketing/src/admin/vouchers/index.ts`

---

### Task 4: Create Marketing Settings Global

**Objective:** Add a Marketing Settings global with voucher/coupon redemption mode configuration.

**File:** `plugins/marketing/src/globals/MarketingSettings.ts`

**Settings:**

- `discountRedemptionMode`: 'exclusive' | 'voucher_first' | 'coupon_first'

---

### Task 5: Implement Voucher Validation Service

**Objective:** Create the voucher validation logic (parallel to coupon validation).

**Functions in `services/vouchers.ts`:**

- `validateVoucher()` - Validate code and calculate applicable amount

---

### Task 6: Implement Voucher Redemption Service

**Objective:** Create the voucher redemption logic that deducts balance and records history.

**Functions:**

- `redeemVoucher()` - Deduct balance and record redemption

---

### Task 7: Add Voucher REST Endpoints to Collection

**Objective:** Expose validation and redemption as REST endpoints.

**Endpoints:**

- `POST /api/vouchers/validate`
- `POST /api/vouchers/redeem`
- `GET /api/vouchers/user/:userId`

---

### Task 8: Export Voucher Functionality from Marketing Plugin

**Objective:** Properly export all voucher-related code from the plugin.

---

### Task 9: Update Asaas Checkout Provider for Voucher Support

**Objective:** Extend the checkout context to support applied vouchers alongside coupons.

---

### Task 10: Update CheckoutItemsReview for Unified Discount Input

**Objective:** Modify the checkout UI to support both coupons and vouchers based on redemption mode.

---

### Task 11: Create MyGiftCards Component for Account Page

**Objective:** Create a new component to display user's vouchers in My Account.

---

### Task 12: Update UserDashboard with Gift Cards Tile

**Objective:** Add "My Gift Cards" navigation tile to the account dashboard.

---

### Task 13: Integrate Voucher Redemption into Payment Flow

**Objective:** Ensure voucher balance is deducted when order is completed.

---

### Task 14: Add Vouchers to Marketing Plugin Documentation

**Objective:** Update documentation with vouchers feature.

---

### Task 15: Final Integration Testing and Polish

**Objective:** End-to-end testing and UI polish.

---

## Security Considerations

1. **Code Generation**: Uses cryptographically secure random bytes
2. **Rate Limiting**: 10 requests per minute per IP for validation endpoint
3. **User Exclusivity**: Vouchers assigned to users cannot be redeemed by others
4. **Atomic Operations**: Balance deduction uses atomic updates to prevent race conditions
5. **Server-Side Validation**: All validation happens server-side, never trust client

## Multi-Currency Support

The voucher system integrates with Asaas's multi-currency architecture:

### Currency Conversion Modes

1. **Manual Mode (Fixed Price Per Currency)**
   - Admin must set explicit `valueIn<CUR>` fields for each currency
   - If not set for a checkout currency, voucher is unavailable
   - Uses proportional balance calculation when partially redeemed

2. **Static Rates Mode**
   - Auto-converts from base currency using admin-defined exchange rates
   - Rates configured in Website Settings → Static Rates

3. **Live API Mode**
   - Auto-converts using live FX rates from configured provider
   - Rates cached and refreshed per FX provider settings

### Implementation Details

- Voucher `initialValue` and `remainingBalance` are stored in the **store default currency**
- When admin selects "Fixed Price Per Currency" mode, the Vouchers collection shows 31 `valueIn<CUR>` fields
- During validation, the checkout currency is passed to determine applicable amount
- During redemption, the amount is converted back to base currency for deduction
- Redemption history stores the base currency amount for consistency

### Admin UI

When `currencyConversionMode === 'manual'` in Website Settings:

- Vouchers collection shows a "Multi-Currency Values" collapsible section
- Admin can set explicit values for each supported currency
- Values not set = voucher unavailable in that currency

When `currencyConversionMode === 'static_rates'` or `'live_api'`:

- Multi-currency values are hidden (or shown as reference only)
- System auto-converts using configured rates

## Success Criteria

- [x] Admin can create vouchers with auto-generated or manual codes
- [x] Vouchers support partial redemption with balance tracking
- [x] User-exclusive vouchers enforce ownership
- [x] Checkout supports coupon OR voucher (configurable)
- [x] Users can view their gift cards in My Account
- [x] Complete decoupling between Marketing and Asaas plugins

---

## Implementation Status

### Completed Tasks

1. **Task 1: Vouchers Collection** ✅
   - Created `vouchers.locales.ts` with bilingual labels
   - Created `vouchers.ts` collection with all required fields
   - Includes code normalization, validation hooks, and auto-set isUsed

2. **Task 2: Voucher Code Generation** ✅
   - Created `services/vouchers.ts` with secure code generation
   - Uses cryptographically secure random bytes
   - 28-character alphabet (excludes ambiguous chars)
   - Includes normalization and display formatting

3. **Task 3: VoucherCodeField Admin Component** ✅
   - Created custom Payload admin field with Generate button
   - Real-time input validation and normalization
   - Bilingual support (en/ar)

4. **Task 4: Marketing Settings Global** ✅
   - Created `MarketingSettings` global with discount redemption mode
   - Three modes: exclusive, voucher_first, coupon_first
   - Default: exclusive (one at a time)
   - Includes caching helper function

5. **Task 5: Voucher Validation Service** ✅
   - `validateVoucher()` function with full validation
   - Checks: active, not used, date range, user exclusivity
   - Calculates applicable amount and new balance

6. **Task 6: Voucher Redemption Service** ✅
   - `redeemVoucher()` function with atomic operations
   - Records redemption history
   - Supports MongoDB $inc for race condition prevention

7. **Task 7: REST Endpoints** ✅
   - POST /api/vouchers/validate
   - POST /api/vouchers/redeem
   - GET /api/vouchers/user/:userId

8. **Task 8: Plugin Exports** ✅
   - All voucher functions exported from index.ts
   - Types exported from types.ts
   - Package.json exports updated

9. **Task 9: Checkout Provider Update** ✅
   - Added `appliedVoucher` state
   - Added `applyVoucher` / `removeVoucher` methods
   - Added `voucherDiscountAmount` and `totalDiscountAmount`

10. **Task 11: MyGiftCards Component** ✅
    - Created client component with voucher card design
    - Shows balance, status, expiry
    - Copy code functionality
    - Empty state handling

11. **Task 12: UserDashboard Tile** ✅
    - Added Gift Cards tile to account dashboard
    - Configurable via `showGiftCards` prop
    - Uses Gift icon from lucide-react

12. **Task 10: CheckoutItemsReview Unified Discount Input** ✅
    - Updated to support both coupons and vouchers
    - Fetches Marketing Settings redemption mode on mount
    - Validates discount codes against both coupons API and vouchers API
    - Shows applied coupon (green) and/or voucher (purple) badges
    - Respects redemption mode (exclusive, voucher_first, coupon_first)
    - Shows helpful hints when both discounts can be applied
    - Displays voucher remaining balance and gift card discount in summary

13. **Task 13: Payment Adapter Integration** ✅
    - Extended `validateCheckoutPricing.service.ts` with voucher validation
    - Extended `pricing.ts` interfaces with voucher result fields
    - Updated Stripe adapter (`stripeCreateIntent.ts`) with voucher metadata
    - Updated Stripe webhooks (`handlePaymentSuccess.ts`, `verifyStripePayment.ts`) with `redeemVoucher` call
    - Updated PayPal adapter (`paypalOrders.action.ts`) with voucher validation and redemption
    - Updated Mollie adapter (`mollieCheckout.action.ts`, `mollieWebhook.ts`) with voucher support
    - Updated Offline checkout (`offlineCheckout.action.ts`) with voucher validation and redemption
    - Wired voucher currency config initialization in Asaas plugin `config.onInit` hook

14. **Task: GiftCardsListBlock** ✅
    - Created block component for use in page builder
    - Server-side rendering with session check
    - Customizable empty state title/description
    - Exported from accounts module

15. **Task 14: Documentation Updates** ✅
    - Updated README.md with comprehensive Vouchers section
    - Added voucher factory function documentation
    - Documented all voucher service functions (validateVoucher, redeemVoucher, getUserVouchers, etc.)
    - Added Marketing Settings documentation
    - Updated Sub-path Exports table with voucher exports
    - Added voucher endpoints to rate limiting table

16. **Task 15: Integration Testing** ✅
    - Created `vouchers.int.spec.ts` with 30 test cases
    - Tests cover code generation, validation, redemption, user vouchers, and settings
    - All tests passing

### Remaining Tasks (For Future Implementation)

(All tasks completed)

---

## Files Created/Modified

### Marketing Plugin (New Files)

- `src/collections/vouchers.locales.ts`
- `src/collections/vouchers.ts`
- `src/collections/vouchers.currencyFields.ts` - Multi-currency value fields generator
- `src/services/vouchers.ts`
- `src/services/voucherCurrency.ts` - Currency conversion utilities
- `src/globals/MarketingSettings.ts`
- `src/admin/vouchers/VoucherCodeField.tsx`
- `src/admin/vouchers/index.ts`

### Marketing Plugin (Modified Files)

- `src/index.ts` - Added voucher exports and plugin registration
- `src/types.ts` - Added Voucher interface and options
- `package.json` - Added admin component export

### Asaas Plugin (Modified Files)

- `src/payments/types.ts` - Added AppliedVoucher interface
- `src/ecommerce/providers/Checkout.provider.tsx` - Added voucher state
- `src/ecommerce/components/checkout/CheckoutItemsReview.tsx` - Unified discount input supporting coupons + vouchers
- `src/ecommerce/services/validateCheckoutPricing.service.ts` - Added voucher validation
- `src/payments/utils/pricing.ts` - Added voucher result fields
- `src/payments/adapters/stripe/stripeCreateIntent.ts` - Added voucher metadata
- `src/payments/adapters/stripe/web-hooks/handlePaymentSuccess.ts` - Added voucher redemption
- `src/payments/adapters/stripe/verifyStripePayment.ts` - Added voucher redemption
- `src/payments/adapters/paypal/paypalOrders.action.ts` - Added voucher support
- `src/payments/adapters/mollie/mollieCheckout.action.ts` - Added voucher metadata
- `src/payments/endpoints/mollieWebhook.ts` - Added voucher redemption
- `src/payments/adapters/offlineCheckout.action.ts` - Added voucher support
- `src/export/index.ts` - Added voucher currency config initialization
- `src/export/accounts.ts` - Added MyGiftCards and GiftCardsListBlock exports

### Asaas Plugin (New Files)

- `src/accounts/components/account/MyGiftCards.client.tsx`
- `src/accounts/blocks/gift-cards-list/Component.tsx`
- `src/accounts/blocks/gift-cards-list/config.ts`
- `src/marketing/voucherCurrencyAdapter.ts` - Asaas currency adapter for vouchers

### Integration Tests (New Files)

- `dev/asaas-demo/tests/int/vouchers.int.spec.ts` - 30 test cases for voucher feature

### Asaas Plugin (Modified Files)

- `src/accounts/components/account/UserDashboard.client.tsx` - Added Gift Cards tile
