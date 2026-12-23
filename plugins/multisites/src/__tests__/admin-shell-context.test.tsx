import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import React from 'react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@payloadcms/next/templates', () => ({
  DefaultTemplate: ({ children }: { children?: React.ReactNode }) =>
    React.createElement('div', { 'data-mock-default-template': 'true' }, children),
}))

import { DefaultTemplate } from '@payloadcms/next/templates'
import { AdminViewShell } from '../admin/views/AdminViewShell'

const requireFromHere = createRequire(import.meta.url)

describe('Multisites AdminViewShell & Payload Singleton Resolution', () => {
  it('resolves aligned @payloadcms/next, @payloadcms/ui, and payload versions across plugins and dev apps', () => {
    const repoRoot = path.resolve(__dirname, '../../../..')
    const workspaces = [
      'plugins/multisites',
      'plugins/realtime',
      'plugins/asaas',
      'dev/multisites-hub',
      'dev/asaas-demo',
    ]

    const resolveVersion = (wsRequire: NodeRequire, pkgName: string) => {
      const resolved = fs.realpathSync(wsRequire.resolve(pkgName))
      let dir = path.dirname(resolved)
      while (dir !== path.dirname(dir)) {
        const pkgJsonPath = path.join(dir, 'package.json')
        if (fs.existsSync(pkgJsonPath)) {
          const pkgJson = JSON.parse(fs.readFileSync(pkgJsonPath, 'utf8'))
          if (pkgJson.name === pkgName.split('/').slice(0, pkgName.startsWith('@') ? 2 : 1).join('/')) {
            return String(pkgJson.version)
          }
        }
        dir = path.dirname(dir)
      }
      return ''
    }

    const nextVersions = new Set<string>()
    const uiVersions = new Set<string>()
    const payloadVersions = new Set<string>()
    const resolvedPayload = new Set<string>()

    for (const rel of workspaces) {
      const wsDir = path.join(repoRoot, rel)
      const wsRequire = createRequire(path.join(wsDir, 'package.json'))
      nextVersions.add(resolveVersion(wsRequire, '@payloadcms/next/templates'))
      uiVersions.add(resolveVersion(wsRequire, '@payloadcms/ui'))
      payloadVersions.add(resolveVersion(wsRequire, 'payload'))
      resolvedPayload.add(fs.realpathSync(wsRequire.resolve('payload')))
    }

    expect(nextVersions.size).toBe(1)
    expect(uiVersions.size).toBe(1)
    expect(payloadVersions.size).toBe(1)
    expect(resolvedPayload.size).toBe(1)
  })

  it('keeps webpack and turbopack singleton resolve aliases aligned across apps and app template', () => {
    const repoRoot = path.resolve(__dirname, '../../../..')
    const nextConfigPaths = [
      'dev/multisites-hub/next.config.ts',
      'dev/asaas-demo/next.config.ts',
      'packages/create-asaas-app/template/next.config.ts',
    ]

    for (const rel of nextConfigPaths) {
      const content = fs.readFileSync(path.join(repoRoot, rel), 'utf8')
      expect(content).toContain("resolveAlias:")
      expect(content).toContain("'@payloadcms/next': './node_modules/@payloadcms/next'")
      expect(content).toContain("'@payloadcms/ui': './node_modules/@payloadcms/ui'")
      expect(content).toContain("react: './node_modules/react'")
      expect(content).toContain("'react-dom': './node_modules/react-dom'")
      expect(content).toContain("payload: './node_modules/payload'")
      expect(content).toContain("path.resolve(dirname, 'node_modules/@payloadcms/next')")
      expect(content).toContain("path.resolve(dirname, 'node_modules/@payloadcms/ui')")
    }
  })

  it('AdminViewShell wraps authorized hub views in the shared DefaultTemplate singleton', async () => {
    const fakePayload = {
      config: {
        routes: { admin: '/admin', api: '/api' },
        admin: { routes: { login: '/login', unauthorized: '/unauthorized' } },
        custom: {
          multisites: {
            enabled: true,
            role: 'hub',
            hub: {},
            agent: {},
          },
        },
      },
      importMap: {},
    }

    const req = {
      user: { id: 'admin-1', role: 'admin', email: 'admin@example.com' },
      payload: fakePayload,
      i18n: { language: 'en' },
      locale: 'en',
    }

    const element = await AdminViewShell({
      viewPath: '/multisites',
      initPageResult: {
        req,
        permissions: { canAccessAdmin: true },
        visibleEntities: { collections: ['multisites-sites'], globals: ['multisites-hub-settings'] },
        locale: 'en',
      },
      children: React.createElement('div', { 'data-testid': 'hub-child' }, 'ok'),
    })

    expect(element.type).toBe(DefaultTemplate)
    const props = element.props as Record<string, any>
    expect(props.visibleEntities).toEqual({
      collections: ['multisites-sites'],
      globals: ['multisites-hub-settings'],
    })
    expect(props.payload).toBe(fakePayload)
    expect(props.user).toEqual(req.user)
    const multisitesPkg = JSON.parse(
      fs.readFileSync(path.resolve(__dirname, '../../package.json'), 'utf8'),
    )
    const expectedPayloadVersion = String(multisitesPkg.devDependencies?.payload || '')
    expect(expectedPayloadVersion).not.toBe('')
    expect(fs.realpathSync(requireFromHere.resolve('@payloadcms/next/templates'))).toContain(
      expectedPayloadVersion,
    )
  })
})
