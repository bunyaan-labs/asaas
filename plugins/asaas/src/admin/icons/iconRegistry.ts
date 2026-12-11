const customIconsRegistry: Record<string, string> = {}

export function registerCustomIcons(icons?: Record<string, string>) {
  if (icons) {
    Object.assign(customIconsRegistry, icons)
  }
}

export function getCustomIcons(): Record<string, string> {
  return customIconsRegistry
}

export function generateCustomIconsCSS(icons: Record<string, string>): string {
  let css = ''
  for (const [slug, icon] of Object.entries(icons)) {
    if (!icon) continue
    let iconUrl = icon.trim()
    if (iconUrl.startsWith('<svg')) {
      const encoded = encodeURIComponent(iconUrl)
      iconUrl = `data:image/svg+xml;utf8,${encoded}`
    }
    css += `
      /* Sidebar Nav Link Icon for ${slug} */
      #nav-${slug} .nav__link-label {
        display: inline-flex !important;
        align-items: center !important;
      }
      #nav-${slug} .nav__link-label::before,
      #nav-${slug} .nav__link-icon,
      #nav-${slug}::before {
        content: '' !important;
        display: inline-block !important;
        width: 1.5rem !important;
        height: 1.5rem !important;
        margin-inline-end: 0.625rem !important;
        background-color: currentColor !important;
        -webkit-mask-image: url("${iconUrl}") !important;
        mask-image: url("${iconUrl}") !important;
        -webkit-mask-size: contain !important;
        mask-size: contain !important;
        -webkit-mask-repeat: no-repeat !important;
        mask-repeat: no-repeat !important;
        -webkit-mask-position: center !important;
        mask-position: center !important;
        opacity: 0.75 !important;
        transition: opacity 0.2s ease-in-out !important;
      }
      #nav-${slug}.nav__link::before {
        display: none !important;
      }
      #nav-${slug}:hover .nav__link-label::before,
      #nav-${slug}.active .nav__link-label::before {
        opacity: 1 !important;
      }

      /* Dashboard Card Icon for ${slug} */
      #card-${slug} h3.card__title,
      #card-${slug} .card__title {
        display: flex !important;
        align-items: center !important;
        gap: 12px !important;
      }
      #card-${slug} h3.card__title::before,
      #card-${slug} .card__title::before {
        content: '' !important;
        display: inline-block !important;
        width: 1.5rem !important;
        height: 1.5rem !important;
        margin-inline-end: 0.625rem !important;
        background-color: currentColor !important;
        -webkit-mask-image: url("${iconUrl}") !important;
        mask-image: url("${iconUrl}") !important;
        -webkit-mask-size: contain !important;
        mask-size: contain !important;
        -webkit-mask-repeat: no-repeat !important;
        mask-repeat: no-repeat !important;
        -webkit-mask-position: center !important;
        mask-position: center !important;
        opacity: 0.75 !important;
      }
    `
  }
  return css
}
