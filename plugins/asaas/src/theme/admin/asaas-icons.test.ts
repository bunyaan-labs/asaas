import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ICONS_SCSS_PATH = path.resolve(__dirname, './asaas-icons.scss')

function loadSassCompiler(): { compileString: (source: string) => { css: string } } | null {
  const require = createRequire(import.meta.url)
  const pnpmDir = path.resolve(__dirname, '../../../../../node_modules/.pnpm')
  const candidatePaths = [__dirname, path.resolve(__dirname, '../../../../..')]

  if (fs.existsSync(pnpmDir)) {
    for (const entry of fs.readdirSync(pnpmDir)) {
      if (entry.startsWith('sass@')) {
        candidatePaths.push(path.join(pnpmDir, entry, 'node_modules'))
      }
    }
  }

  try {
    const sassPath = require.resolve('sass', { paths: candidatePaths })
    return require(sassPath)
  } catch {
    return null
  }
}

describe('Admin sidebar and Summary Widget collection/global icons', () => {
  const scssSource = fs.readFileSync(ICONS_SCSS_PATH, 'utf8')

  it('defines sidebar and Summary Widget icon rules for marketing cookie-consent and mcp API keys', () => {
    // Marketing plugin Cookie Consent (Global + Collection fallback selectors)
    expect(scssSource).toContain('#nav-global-cookie-consent')
    expect(scssSource).toContain('#nav-cookie-consent')
    expect(scssSource).toContain('#card-cookie-consent h3.card__title')
    expect(scssSource).toContain('#card-cookie-consent .card__title')
    expect(scssSource).toContain(".nav__link[href*='/globals/cookie-consent']")

    // MCP plugin API Keys collection selectors
    expect(scssSource).toContain('#nav-payload-mcp-api-keys')
    expect(scssSource).toContain('#card-payload-mcp-api-keys h3.card__title')
    expect(scssSource).toContain('#card-payload-mcp-api-keys .card__title')
    expect(scssSource).toContain(".nav__link[href*='/collections/payload-mcp-api-keys']")
  })

  it('compiles asaas-icons.scss via Sass and emits valid SVG mask rules for both targets', () => {
    const sass = loadSassCompiler()
    expect(sass).not.toBeNull()

    const { css } = sass!.compileString(scssSource)

    // Sidebar link label ::before icon masks
    expect(css).toContain('#nav-global-cookie-consent .nav__link-label::before')
    expect(css).toContain('#nav-payload-mcp-api-keys .nav__link-label::before')

    // Collections & Globals Summary Widget card title ::before icon masks
    expect(css).toContain('#card-cookie-consent h3.card__title::before')
    expect(css).toContain('#card-payload-mcp-api-keys h3.card__title::before')

    // Decode and validate the embedded SVG data URIs
    const dataUriMatches = Array.from(
      css.matchAll(/url\("(data:image\/svg\+xml,[^"]+)"\)/g),
      (m) => m[1],
    )
    expect(dataUriMatches.length).toBeGreaterThan(0)

    const cookieMatch = css.match(
      /#nav-global-cookie-consent[\s\S]*?mask-image:\s*url\("(data:image\/svg\+xml,[^"]+)"\)/,
    )
    const mcpMatch = css.match(
      /#nav-payload-mcp-api-keys[\s\S]*?mask-image:\s*url\("(data:image\/svg\+xml,[^"]+)"\)/,
    )

    expect(cookieMatch?.[1]).toBeDefined()
    expect(mcpMatch?.[1]).toBeDefined()

    const decodedCookieSvg = decodeURIComponent(
      cookieMatch![1].replace('data:image/svg+xml,', ''),
    )
    const decodedMcpSvg = decodeURIComponent(
      mcpMatch![1].replace('data:image/svg+xml,', ''),
    )

    expect(decodedCookieSvg).toContain('<svg ')
    expect(decodedCookieSvg).toContain('viewBox="0 0 24 24"')
    expect(decodedCookieSvg).toContain('</svg>')

    expect(decodedMcpSvg).toContain('<svg ')
    expect(decodedMcpSvg).toContain('viewBox="0 0 24 24"')
    expect(decodedMcpSvg).toContain('</svg>')
  })

  it('defines and compiles sidebar and Summary Widget icons for all Multisites Network collections and globals', () => {
    const globals = ['multisites-agent-settings', 'multisites-hub-settings']
    const collections = [
      'multisites-sites',
      'multisites-health-checks',
      'multisites-events',
      'multisites-security-incidents',
      'multisites-audit-logs',
    ]

    for (const slug of globals) {
      expect(scssSource).toContain(`#nav-global-${slug}`)
      expect(scssSource).toContain(`#nav-${slug}`)
      expect(scssSource).toContain(`#card-${slug} h3.card__title`)
      expect(scssSource).toContain(`#card-${slug} .card__title`)
      expect(scssSource).toContain(`.nav__link[href*='/globals/${slug}']`)
    }

    for (const slug of collections) {
      expect(scssSource).toContain(`#nav-${slug}`)
      expect(scssSource).toContain(`#card-${slug} h3.card__title`)
      expect(scssSource).toContain(`#card-${slug} .card__title`)
      expect(scssSource).toContain(`.nav__link[href*='/collections/${slug}']`)
    }

    const sass = loadSassCompiler()
    expect(sass).not.toBeNull()

    const { css } = sass!.compileString(scssSource)

    for (const slug of [...globals, ...collections]) {
      expect(css).toContain(`#nav-${slug} .nav__link-label::before`)
      expect(css).toContain(`#card-${slug} h3.card__title::before`)

      const match = css.match(
        new RegExp(`#nav-${slug}[\\s\\S]*?mask-image:\\s*url\\("(data:image\\/svg\\+xml,[^"]+)"\\)`),
      )
      expect(match?.[1]).toBeDefined()
      const decodedSvg = decodeURIComponent(match![1].replace('data:image/svg+xml,', ''))
      expect(decodedSvg).toContain('<svg ')
      expect(decodedSvg).toContain('viewBox="0 0 24 24"')
      expect(decodedSvg).toContain('</svg>')
    }
  })

  it('defines and compiles sidebar and Summary Widget icons for all LiveKit collections and global', () => {
    const globals = ['livekit-settings']
    const collections = ['live-rooms', 'live-recordings', 'live-sessions', 'live-audit-logs']

    for (const slug of globals) {
      expect(scssSource).toContain(`#nav-global-${slug}`)
      expect(scssSource).toContain(`#nav-${slug}`)
      expect(scssSource).toContain(`#card-${slug} h3.card__title`)
      expect(scssSource).toContain(`#card-${slug} .card__title`)
      expect(scssSource).toContain(`.nav__link[href*='/globals/${slug}']`)
    }

    for (const slug of collections) {
      expect(scssSource).toContain(`#nav-${slug}`)
      expect(scssSource).toContain(`#card-${slug} h3.card__title`)
      expect(scssSource).toContain(`#card-${slug} .card__title`)
      expect(scssSource).toContain(`.nav__link[href*='/collections/${slug}']`)
    }

    const sass = loadSassCompiler()
    expect(sass).not.toBeNull()

    const { css } = sass!.compileString(scssSource)

    for (const slug of [...globals, ...collections]) {
      expect(css).toContain(`#nav-${slug} .nav__link-label::before`)
      expect(css).toContain(`#card-${slug} h3.card__title::before`)

      const match = css.match(
        new RegExp(`#nav-${slug}[\\s\\S]*?mask-image:\\s*url\\("(data:image\\/svg\\+xml,[^"]+)"\\)`),
      )
      expect(match?.[1]).toBeDefined()
      const decodedSvg = decodeURIComponent(match![1].replace('data:image/svg+xml,', ''))
      expect(decodedSvg).toContain('<svg ')
      expect(decodedSvg).toContain('viewBox="0 0 24 24"')
      expect(decodedSvg).toContain('</svg>')
    }
  })
})
