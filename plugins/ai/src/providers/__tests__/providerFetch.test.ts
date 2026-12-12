import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { resilientProviderFetch } from '../providerFetch'

describe('resilientProviderFetch', () => {
  const originalFetch = globalThis.fetch
  const servers: http.Server[] = []

  afterEach(async () => {
    globalThis.fetch = originalFetch
    vi.restoreAllMocks()
    await Promise.all(
      servers.splice(0).map(
        (srv) =>
          new Promise<void>((resolve) => {
            srv.close(() => resolve())
          }),
      ),
    )
  })

  it('returns the default fetch response directly when it succeeds', async () => {
    const expected = new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    })
    const fetchSpy = vi.fn().mockResolvedValue(expected)
    globalThis.fetch = fetchSpy

    const res = await resilientProviderFetch('https://api.example.com/v1/chat', {
      method: 'POST',
      body: '{"hello":"world"}',
    })

    expect(fetchSpy).toHaveBeenCalledTimes(1)
    expect(res).toBe(expected)
  })

  it('falls back to IPv4 transport when default fetch fails with ECONNRESET', async () => {
    const server = http.createServer((req, res) => {
      const chunks: Buffer[] = []
      req.on('data', (chunk) => chunks.push(chunk))
      req.on('end', () => {
        const bodyText = Buffer.concat(chunks).toString('utf8')
        res.writeHead(200, {
          'content-type': 'application/json',
          'x-req-method': req.method ?? '',
        })
        res.end(JSON.stringify({ echoed: JSON.parse(bodyText), auth: req.headers.authorization }))
      })
    })
    servers.push(server)

    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve())
    })
    const { port } = server.address() as AddressInfo

    const socketErr = Object.assign(new Error('fetch failed'), {
      cause: Object.assign(new Error('read ECONNRESET'), { code: 'ECONNRESET' }),
    })
    globalThis.fetch = vi.fn().mockRejectedValue(socketErr)

    const res = await resilientProviderFetch(`http://localhost:${port}/v1/chat`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: 'Bearer test-key',
      },
      body: JSON.stringify({ prompt: 'ping' }),
    })

    expect(res.status).toBe(200)
    expect(res.headers.get('x-req-method')).toBe('POST')
    expect(await res.json()).toEqual({
      echoed: { prompt: 'ping' },
      auth: 'Bearer test-key',
    })
  })

  it('falls back on AggregateError nested ECONNREFUSED errors', async () => {
    const server = http.createServer((_req, res) => {
      res.writeHead(200, { 'content-type': 'text/plain' })
      res.end('ok')
    })
    servers.push(server)

    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve())
    })
    const { port } = server.address() as AddressInfo

    const aggErr = new AggregateError(
      [Object.assign(new Error('connect ECONNREFUSED ::1'), { code: 'ECONNREFUSED' })],
      'connect ECONNREFUSED',
    )
    globalThis.fetch = vi.fn().mockRejectedValue(Object.assign(new Error('fetch failed'), { cause: aggErr }))

    const res = await resilientProviderFetch(`http://localhost:${port}/health`)
    expect(res.status).toBe(200)
    expect(await res.text()).toBe('ok')
  })

  it('does not retry non-network errors, aborted requests, or explicit IPv4 literals', async () => {
    const syntaxErr = new SyntaxError('bad input')
    globalThis.fetch = vi.fn().mockRejectedValue(syntaxErr)
    await expect(resilientProviderFetch('https://api.example.com/v1')).rejects.toBe(syntaxErr)

    const controller = new AbortController()
    controller.abort()
    const resetErr = Object.assign(new Error('read ECONNRESET'), { code: 'ECONNRESET' })
    globalThis.fetch = vi.fn().mockRejectedValue(resetErr)
    await expect(
      resilientProviderFetch('https://api.example.com/v1', { signal: controller.signal }),
    ).rejects.toBe(resetErr)

    await expect(resilientProviderFetch('http://127.0.0.1:1/v1')).rejects.toBe(resetErr)
  })
})
