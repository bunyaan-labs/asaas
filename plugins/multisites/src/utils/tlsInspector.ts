import { isIP } from 'node:net'
import tls from 'node:tls'

export interface TlsInspectionResult {
  expiresAt?: string
  daysRemaining?: number
  issuer?: string
  subjectCN?: string
  error?: string
}

export async function inspectTlsCertificate(
  targetUrl: string,
  timeoutMs = 4000,
): Promise<TlsInspectionResult> {
  let parsed: URL
  try {
    parsed = new URL(targetUrl)
  } catch {
    return { error: 'Invalid URL' }
  }

  if (parsed.protocol !== 'https:') {
    return {}
  }

  const host = parsed.hostname.replace(/^\[|\]$/g, '')
  const port = parsed.port ? Number(parsed.port) : 443

  return new Promise<TlsInspectionResult>((resolve) => {
    let settled = false
    const finish = (result: TlsInspectionResult) => {
      if (settled) return
      settled = true
      try {
        socket.destroy()
      } catch {
        // ignore cleanup error
      }
      resolve(result)
    }

    const socket = tls.connect(
      {
        host,
        port,
        ...(isIP(host) === 0 ? { servername: host } : {}),
        rejectUnauthorized: false,
      },
      () => {
        try {
          const cert = socket.getPeerCertificate(false)
          if (!cert || !cert.valid_to) {
            finish({ error: 'No TLS peer certificate returned' })
            return
          }
          const expiresDate = new Date(cert.valid_to)
          if (Number.isNaN(expiresDate.getTime())) {
            finish({ error: 'Unparseable certificate expiry date' })
            return
          }
          const diffMs = expiresDate.getTime() - Date.now()
          const daysRemaining = Math.floor(diffMs / (1000 * 60 * 60 * 24))
          finish({
            expiresAt: expiresDate.toISOString(),
            daysRemaining,
            issuer:
              typeof cert.issuer?.O === 'string'
                ? cert.issuer.O
                : typeof cert.issuer?.CN === 'string'
                  ? cert.issuer.CN
                  : undefined,
            subjectCN: typeof cert.subject?.CN === 'string' ? cert.subject.CN : undefined,
          })
        } catch (err) {
          finish({ error: err instanceof Error ? err.message : String(err) })
        }
      },
    )

    socket.setTimeout(timeoutMs, () => {
      finish({ error: 'TLS inspection timed out' })
    })

    socket.on('error', (err) => {
      finish({ error: err.message })
    })
  })
}
