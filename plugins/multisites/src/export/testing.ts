import type { Config, Payload, PayloadRequest } from 'payload'
import { multisitesPlugin } from '../plugin'
import { signMultisitesRequest } from '../security/hmac'
import type { MultisitesPluginOptions } from '../types'

export interface InMemoryPayloadHarness {
  payload: Payload
  config: Config
  collectionsData: Map<string, Array<Record<string, any>>>
  globalsData: Map<string, Record<string, any>>
  callEndpoint: (args: {
    path: string
    method: string
    body?: unknown
    rawBody?: string
    headers?: Record<string, string>
    user?: Record<string, any> | null
    routeParams?: Record<string, string>
    query?: Record<string, string>
  }) => Promise<Response>
}

function matchesWhere(doc: Record<string, any>, where?: Record<string, any>): boolean {
  if (!where || Object.keys(where).length === 0) return true

  if (Array.isArray(where.and)) {
    return where.and.every((sub) => matchesWhere(doc, sub))
  }
  if (Array.isArray(where.or)) {
    return where.or.some((sub) => matchesWhere(doc, sub))
  }

  for (const [field, cond] of Object.entries(where)) {
    const rawVal = doc[field]
    const val = rawVal && typeof rawVal === 'object' && 'id' in rawVal ? rawVal.id : rawVal
    if (!cond || typeof cond !== 'object') {
      if (val !== cond) return false
      continue
    }

    if ('equals' in cond) {
      const target = cond.equals
      if (typeof val === 'string' && typeof target === 'string' && field === 'email') {
        if (val.toLowerCase() !== target.toLowerCase()) return false
      } else if (val !== target && String(val) !== String(target)) {
        return false
      }
    }
    if ('not_equals' in cond) {
      if (val === cond.not_equals) return false
    }
    if ('in' in cond && Array.isArray(cond.in)) {
      if (!cond.in.includes(val)) return false
    }
    if ('greater_than' in cond) {
      if (String(val ?? '') <= String(cond.greater_than)) return false
    }
    if ('less_than' in cond) {
      if (String(val ?? '') >= String(cond.less_than)) return false
    }
  }

  return true
}

function matchEndpointPath(
  pattern: string,
  actualPath: string,
): Record<string, string> | null {
  const pParts = pattern.replace(/^\/+|\/+$/g, '').split('/')
  const aParts = actualPath.replace(/^\/+|\/+$/g, '').split('/')
  if (pParts.length !== aParts.length) return null

  const params: Record<string, string> = {}
  for (let i = 0; i < pParts.length; i += 1) {
    const pp = pParts[i]!
    const ap = aParts[i]!
    if (pp.startsWith(':')) {
      params[pp.slice(1)] = decodeURIComponent(ap)
    } else if (pp !== ap) {
      return null
    }
  }
  return params
}

/**
 * Creates a lightweight in-memory Payload test harness backed by real
 * `multisitesPlugin` collections, hooks, globals, and endpoints for fast
 * Hub <-> Spoke integration tests in Vitest.
 */
export async function createMockMultisitesApp(args: {
  pluginOptions: MultisitesPluginOptions
  seedCollections?: Record<string, Array<Record<string, any>>>
  seedGlobals?: Record<string, Record<string, any>>
  baseUrl?: string
  secret?: string
  onSendEmail?: (msg: any) => Promise<void>
}): Promise<InMemoryPayloadHarness> {
  const baseConfig: Config = {
    secret: args.secret ?? 'test_secret_at_least_32_characters_long_123456',
    collections: [
      {
        slug: 'users',
        auth: true,
        fields: [
          { name: 'email', type: 'email' },
          { name: 'role', type: 'text' },
          { name: 'approveStatus', type: 'text' },
          { name: 'mustResetPassword', type: 'checkbox' },
        ],
      },
    ],
    globals: [],
    endpoints: [],
  } as any

  const assembledConfig = await multisitesPlugin(args.pluginOptions)(baseConfig)

  const collectionsData = new Map<string, Array<Record<string, any>>>()
  const globalsData = new Map<string, Record<string, any>>()
  let seqId = 1

  for (const col of assembledConfig.collections ?? []) {
    collectionsData.set(col.slug, [...(args.seedCollections?.[col.slug] ?? [])])
  }
  if (args.seedCollections) {
    for (const [slug, docs] of Object.entries(args.seedCollections)) {
      if (!collectionsData.has(slug)) collectionsData.set(slug, [...docs])
    }
  }

  for (const glob of assembledConfig.globals ?? []) {
    globalsData.set(glob.slug, { ...(args.seedGlobals?.[glob.slug] ?? {}) })
  }
  if (args.seedGlobals) {
    const existingGlobalSlugs = new Set((assembledConfig.globals ?? []).map((g) => g.slug))
    for (const [slug, doc] of Object.entries(args.seedGlobals)) {
      globalsData.set(slug, { ...(globalsData.get(slug) ?? {}), ...doc })
      if (!existingGlobalSlugs.has(slug)) {
        assembledConfig.globals = [
          ...(assembledConfig.globals ?? []),
          { slug, fields: [] } as any,
        ]
        existingGlobalSlugs.add(slug)
      }
    }
  }

  const getCollectionConfig = (slug: string) =>
    (assembledConfig.collections ?? []).find((c) => c.slug === slug)
  const getGlobalConfig = (slug: string) =>
    (assembledConfig.globals ?? []).find((g) => g.slug === slug)

  const runGlobalAfterRead = async (slug: string, doc: any, context?: any) => {
    const cfg = getGlobalConfig(slug)
    let out = { ...doc }
    for (const hook of cfg?.hooks?.afterRead ?? []) {
      out = (await (hook as any)({ doc: out, context, req: { payload } })) ?? out
    }
    return out
  }

  const runColAfterRead = async (slug: string, doc: any, context?: any) => {
    const cfg = getCollectionConfig(slug)
    let out = { ...doc }
    for (const hook of cfg?.hooks?.afterRead ?? []) {
      out = (await (hook as any)({ doc: out, context, req: { payload } })) ?? out
    }
    return out
  }

  const payload = {
    config: assembledConfig,
    secret: baseConfig.secret,
    logger: {
      info: () => {},
      warn: () => {},
      error: () => {},
      debug: () => {},
    },
    ...(args.onSendEmail ? { sendEmail: args.onSendEmail } : {}),
    async find({ collection, where, limit = 100, context }: any) {
      const list = collectionsData.get(collection) ?? []
      const filtered = list.filter((d) => matchesWhere(d, where)).slice(0, limit)
      const docs = await Promise.all(filtered.map((d) => runColAfterRead(collection, d, context)))
      return { docs, totalDocs: filtered.length }
    },
    async findByID({ collection, id, context }: any) {
      const list = collectionsData.get(collection) ?? []
      const doc = list.find((d) => String(d.id) === String(id))
      if (!doc) throw new Error(`${collection} ${id} not found`)
      return runColAfterRead(collection, doc, context)
    },
    async count({ collection, where }: any) {
      const list = collectionsData.get(collection) ?? []
      const filtered = list.filter((d) => matchesWhere(d, where))
      return { totalDocs: filtered.length }
    },
    async create({ collection, data, context }: any) {
      const cfg = getCollectionConfig(collection)
      let next = {
        id: data.id ?? `${collection}-${seqId++}`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        ...data,
      }
      for (const hook of cfg?.hooks?.beforeValidate ?? []) {
        next =
          (await (hook as any)({
            data: next,
            operation: 'create',
            context,
            req: { payload },
          })) ?? next
      }
      for (const hook of cfg?.hooks?.beforeChange ?? []) {
        next =
          (await (hook as any)({
            data: next,
            operation: 'create',
            context,
            req: { payload },
          })) ?? next
      }
      const list = collectionsData.get(collection) ?? []
      list.push(next)
      collectionsData.set(collection, list)
      return runColAfterRead(collection, next, context)
    },
    async update({ collection, id, data, where, context }: any) {
      const list = collectionsData.get(collection) ?? []
      const cfg = getCollectionConfig(collection)
      const updatedDocs: any[] = []

      for (let i = 0; i < list.length; i += 1) {
        const cur = list[i]!
        const match = id !== undefined ? String(cur.id) === String(id) : matchesWhere(cur, where)
        if (!match) continue

        let merged = { ...cur, ...data, updatedAt: new Date().toISOString() }
        for (const hook of cfg?.hooks?.beforeValidate ?? []) {
          merged =
            (await (hook as any)({
              data: merged,
              originalDoc: cur,
              operation: 'update',
              context,
              req: { payload },
            })) ?? merged
        }
        for (const hook of cfg?.hooks?.beforeChange ?? []) {
          merged =
            (await (hook as any)({
              data: merged,
              originalDoc: cur,
              operation: 'update',
              context,
              req: { payload },
            })) ?? merged
        }
        list[i] = merged
        updatedDocs.push(await runColAfterRead(collection, merged, context))
      }

      if (id !== undefined) {
        if (!updatedDocs[0]) throw new Error(`${collection} ${id} not found`)
        return updatedDocs[0]
      }
      return { docs: updatedDocs }
    },
    async delete({ collection, id, where }: any) {
      const list = collectionsData.get(collection) ?? []
      const deleted: any[] = []
      const kept: any[] = []
      for (const doc of list) {
        const match = id !== undefined ? String(doc.id) === String(id) : matchesWhere(doc, where)
        if (match) deleted.push(doc)
        else kept.push(doc)
      }
      collectionsData.set(collection, kept)
      return id !== undefined ? deleted[0] : { docs: deleted }
    },
    async findGlobal({ slug, context }: any) {
      const raw = globalsData.get(slug) ?? {}
      return runGlobalAfterRead(slug, raw, context)
    },
    async updateGlobal({ slug, data, context }: any) {
      const prev = globalsData.get(slug) ?? {}
      const cfg = getGlobalConfig(slug)
      let next = { ...prev, ...data }
      for (const hook of cfg?.hooks?.beforeChange ?? []) {
        next =
          (await (hook as any)({
            data: next,
            originalDoc: prev,
            context,
            req: { payload },
          })) ?? next
      }
      globalsData.set(slug, next)
      return runGlobalAfterRead(slug, next, context)
    },
  } as unknown as Payload

  const callEndpoint: InMemoryPayloadHarness['callEndpoint'] = async (callArgs) => {
    const cleanPath = callArgs.path.startsWith('/api')
      ? callArgs.path.slice('/api'.length)
      : callArgs.path
    const methodLower = callArgs.method.toLowerCase()

    for (const ep of assembledConfig.endpoints ?? []) {
      if (ep.method !== methodLower) continue
      const params = matchEndpointPath(ep.path, cleanPath)
      if (!params) continue

      const queryStr = callArgs.query
        ? `?${new URLSearchParams(callArgs.query).toString()}`
        : ''
      const fullUrl = `${args.baseUrl ?? 'http://localhost:3000'}/api${cleanPath}${queryStr}`
      const rawBody =
        callArgs.rawBody ??
        (callArgs.body !== undefined ? JSON.stringify(callArgs.body) : '')

      const req = new Request(fullUrl, {
        method: callArgs.method.toUpperCase(),
        headers: callArgs.headers,
        ...(callArgs.method.toUpperCase() !== 'GET' && callArgs.method.toUpperCase() !== 'HEAD'
          ? { body: rawBody }
          : {}),
      }) as unknown as PayloadRequest

      Object.assign(req, {
        payload,
        user: callArgs.user ?? null,
        routeParams: params,
        rawBody,
      })

      return (ep.handler as any)(req)
    }

    return Response.json({ error: `No endpoint matched ${callArgs.method} ${callArgs.path}` }, { status: 404 })
  }

  return {
    payload,
    config: assembledConfig,
    collectionsData,
    globalsData,
    callEndpoint,
  }
}

export { signMultisitesRequest }
