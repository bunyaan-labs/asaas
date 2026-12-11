import { describe, expect, it } from 'vitest'
import { i18n } from './index'

describe('i18n cart and checkout translations', () => {
  const en = i18n.en as any
  const ar = i18n.ar as any

  it('contains all price-change notification keys in English and Arabic', () => {
    // English assertions
    expect(en.cart?.priceChanged).toBe('Price updated:')
    expect(en.cart?.was).toBe('was')
    expect(en.cart?.now).toBe('now')
    expect(en.cart?.priceNoticeTitle).toBe('Price Adjustment Notice')
    expect(typeof en.cart?.priceNoticeDesc).toBe('string')
    expect(en.cart?.clearCartConfirmTitle).toBe('Empty your cart?')
    expect(typeof en.cart?.clearCartConfirmDescription).toBe('string')
    expect(en.cart?.clearCartConfirmAction).toBe('Yes, Clear Cart')
    expect(en.cart?.clearCartCancelAction).toBe('Keep Items')

    // Arabic assertions
    expect(ar.cart?.priceChanged).toBe('تم تحديث السعر:')
    expect(ar.cart?.was).toBe('كان')
    expect(ar.cart?.now).toBe('الآن')
    expect(ar.cart?.priceNoticeTitle).toBe('تنبيه تعديل الأسعار')
    expect(typeof ar.cart?.priceNoticeDesc).toBe('string')
    expect(ar.cart?.clearCartConfirmTitle).toBe('تفريغ سلة المشتريات؟')
    expect(typeof ar.cart?.clearCartConfirmDescription).toBe('string')
    expect(ar.cart?.clearCartConfirmAction).toBe('نعم، تفريغ السلة')
    expect(ar.cart?.clearCartCancelAction).toBe('الاحتفاظ بالمنتجات')
  })

  it('contains checkout price-change and validation halt notices in EN and AR', () => {
    expect(en.checkout?.priceChangeNoticeTitle).toBe('Price Adjustment Notice')
    expect(typeof en.checkout?.priceChangeHaltNotice).toBe('string')
    expect(typeof en.checkout?.itemUnavailableHaltNotice).toBe('string')
    expect(typeof en.checkout?.validEmailRequired).toBe('string')

    expect(ar.checkout?.priceChangeNoticeTitle).toBe('تنبيه تعديل الأسعار')
    expect(typeof ar.checkout?.priceChangeHaltNotice).toBe('string')
    expect(typeof ar.checkout?.itemUnavailableHaltNotice).toBe('string')
    expect(typeof ar.checkout?.validEmailRequired).toBe('string')
  })

  it('contains checkout country shipping availability and disabled payment notices in EN and AR', () => {
    expect(typeof en.checkout?.noShippingToCountry).toBe('string')
    expect(typeof en.checkout?.noShippingToCountryTitle).toBe('string')
    expect(typeof en.checkout?.noShippingToCountryDesc).toBe('string')
    expect(typeof en.checkout?.noShippingToCountryToast).toBe('string')
    expect(typeof en.checkout?.paymentDisabledNoShippingTitle).toBe('string')
    expect(typeof en.checkout?.paymentDisabledNoShippingDesc).toBe('string')
    expect(typeof en.checkout?.selectDeliveryOptionFirst).toBe('string')

    expect(typeof ar.checkout?.noShippingToCountry).toBe('string')
    expect(typeof ar.checkout?.noShippingToCountryTitle).toBe('string')
    expect(typeof ar.checkout?.noShippingToCountryDesc).toBe('string')
    expect(typeof ar.checkout?.noShippingToCountryToast).toBe('string')
    expect(typeof ar.checkout?.paymentDisabledNoShippingTitle).toBe('string')
    expect(typeof ar.checkout?.paymentDisabledNoShippingDesc).toBe('string')
    expect(typeof ar.checkout?.selectDeliveryOptionFirst).toBe('string')
  })

  it('contains general action strings in EN and AR', () => {
    expect(en.general?.loading).toBe('Loading…')
    expect(en.general?.dismiss).toBe('Dismiss')

    expect(ar.general?.loading).toBe('جاري التحميل…')
    expect(ar.general?.dismiss).toBe('تخطي')
  })

  it('contains common namespace with home, search, and action strings in EN and AR', () => {
    expect(en.common?.home).toBe('Home')
    expect(en.common?.search).toBe('Search')
    expect(en.common?.loading).toBe('Loading…')

    expect(ar.common?.home).toBe('الرئيسية')
    expect(ar.common?.search).toBe('بحث')
    expect(ar.common?.loading).toBe('جارٍ التحميل…')
  })

  it('contains search namespace with all search keys in EN and AR', () => {
    expect(en.search?.title).toBe('Search Results')
    expect(ar.search?.title).toBe('نتائج البحث')
    expect(en.search?.posts).toBe('Posts')
    expect(ar.search?.posts).toBe('المنشورات')
    expect(en.search?.services).toBe('Services')
    expect(ar.search?.services).toBe('الخدمات')
    expect(en.search?.products).toBe('Products')
    expect(ar.search?.products).toBe('المنتجات')
    expect(en.search?.pages).toBe('Pages')
    expect(ar.search?.pages).toBe('الصفحات')
  })

  it('contains single product hero & variation prompt keys in EN and AR', () => {
    for (const key of [
      'viewDetails',
      'selectVariationPrompt',
      'optionsUnavailable',
      'featuredProduct',
      'singleProductHeroTitle',
      'selectProductInAdmin',
      'enterDescriptionPlaceholder',
      'featureHighlightPlaceholder',
      'reviewsCount',
      'previousImage',
      'nextImage',
      'imageIndex',
    ]) {
      expect(typeof en.products?.[key]).toBe('string')
      expect(typeof ar.products?.[key]).toBe('string')
      expect(en.products?.[key]?.length).toBeGreaterThan(0)
      expect(ar.products?.[key]?.length).toBeGreaterThan(0)
    }
  })
})
