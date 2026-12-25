import { asaasProxy } from '@bunyaan/asaas/proxy'

// Next.js requires the segment `config` to be declared inline as a literal
// (it is statically parsed at build time), so it cannot be re-exported.
export const proxy = asaasProxy

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}
