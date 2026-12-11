const COMMON_AR_TO_EN: Record<string, string> = {
  'نحن': 'About Us',
  'من نحن': 'About Us',
  'الرئيسية': 'Home',
  'اتصل بنا': 'Contact Us',
  'تواصل معنا': 'Contact Us',
  'الخدمات': 'Services',
  'خدماتنا': 'Our Services',
  'المنتجات': 'Products',
  'منتجاتنا': 'Our Products',
  'المدونة': 'Blog',
  'المقالات': 'Articles',
  'الشروط والأحكام': 'Terms & Conditions',
  'سياسة الخصوصية': 'Privacy Policy',
}

const COMMON_EN_TO_AR: Record<string, string> = {
  about: 'من نحن',
  'about us': 'من نحن',
  home: 'الرئيسية',
  contact: 'اتصل بنا',
  'contact us': 'اتصل بنا',
  services: 'الخدمات',
  products: 'المنتجات',
  blog: 'المدونة',
  posts: 'المنشورات',
  terms: 'الشروط والأحكام',
  privacy: 'سياسة الخصوصية',
}

/**
 * Resolves a title specific to the requested locale.
 * Prevents showing multiple languages concatenated (e.g. "About Us من نحن").
 *
 * Safe to use in both Server and Client components.
 */
export function extractTitleForLocale(item: any, targetLocale?: string): string {
  if (!item) return ''
  const isAr = targetLocale === 'ar'

  // 1. Check explicit localized title fields first if available
  if (isAr && item.titleAr && typeof item.titleAr === 'string' && item.titleAr.trim()) {
    return item.titleAr.trim()
  }
  if (!isAr && item.titleEn && typeof item.titleEn === 'string' && item.titleEn.trim()) {
    return item.titleEn.trim()
  }

  // 2. Try populated original document if available in doc.value
  const orig = typeof item.doc?.value === 'object' ? item.doc.value : null
  const rawTitle = orig?.title || orig?.name || orig?.meta?.title || item.title || item.name

  // If rawTitle is a localized object { en: '...', ar: '...' }
  if (rawTitle && typeof rawTitle === 'object') {
    if (targetLocale && typeof rawTitle[targetLocale] === 'string' && rawTitle[targetLocale].trim()) {
      return rawTitle[targetLocale].trim()
    }
    if (isAr && typeof rawTitle.ar === 'string' && rawTitle.ar.trim()) return rawTitle.ar.trim()
    if (!isAr && typeof rawTitle.en === 'string' && rawTitle.en.trim()) return rawTitle.en.trim()
    const firstStr = Object.values(rawTitle).find((v) => typeof v === 'string' && (v as string).trim())
    if (firstStr) return (firstStr as string).trim()
  }

  // 3. If it's a string, check if it contains both Arabic and English text (e.g. joined by previous sync)
  if (typeof rawTitle === 'string') {
    const trimmed = rawTitle.trim()
    const hasArabic = /[\u0600-\u06FF]/.test(trimmed)
    const hasLatin = /[a-zA-Z]/.test(trimmed)

    if (hasArabic && hasLatin) {
      // Check for common separators: " - ", " / ", " | "
      const parts = trimmed.split(/\s*[-/|]\s*/)
      if (parts.length > 1) {
        for (const p of parts) {
          const partHasArabic = /[\u0600-\u06FF]/.test(p)
          if (isAr && partHasArabic && p.trim()) return p.trim()
          if (!isAr && !partHasArabic && p.trim()) return p.trim()
        }
      }

      // If joined by spaces without punctuation (e.g. "About Us من نحن" or "من نحن About Us")
      if (isAr) {
        const arMatch = trimmed.match(/[\u0600-\u06FF0-9\s!?,.'"-]+/g)
        if (arMatch && arMatch.length > 0) {
          const arText = arMatch.join(' ').replace(/\s+/g, ' ').trim()
          if (arText.length > 0) return arText
        }
      } else {
        const enMatch = trimmed.match(/[a-zA-Z0-9\s!?,.'"-]+/g)
        if (enMatch && enMatch.length > 0) {
          const enText = enMatch.join(' ').replace(/\s+/g, ' ').trim()
          if (enText.length > 0) return enText
        }
      }
    }

    // If browsing in English, but the stored title is purely Arabic (e.g. "نحن"):
    if (!isAr && hasArabic && !hasLatin) {
      // Check common dictionary map
      if (COMMON_AR_TO_EN[trimmed]) {
        return COMMON_AR_TO_EN[trimmed]
      }
      const slugCandidate = item.slug || orig?.slug || ''
      if (slugCandidate && typeof slugCandidate === 'string' && !/[\u0600-\u06FF]/.test(slugCandidate)) {
        return slugCandidate.charAt(0).toUpperCase() + slugCandidate.slice(1).replace(/-/g, ' ')
      }
      if (COMMON_AR_TO_EN[slugCandidate]) {
        return COMMON_AR_TO_EN[slugCandidate]
      }
    }

    // If browsing in Arabic, but stored title is purely Latin (e.g. "about"):
    if (isAr && !hasArabic && hasLatin) {
      const lower = trimmed.toLowerCase()
      if (COMMON_EN_TO_AR[lower]) {
        return COMMON_EN_TO_AR[lower]
      }
      const slugCandidate = (item.slug || orig?.slug || '').toLowerCase()
      if (COMMON_EN_TO_AR[slugCandidate]) {
        return COMMON_EN_TO_AR[slugCandidate]
      }
      if (item.titleAr && typeof item.titleAr === 'string') return item.titleAr.trim()
    }

    return trimmed
  }

  return item.slug || ''
}

