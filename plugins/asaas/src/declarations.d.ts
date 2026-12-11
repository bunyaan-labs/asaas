declare module 'react-simple-maps' {
  import * as React from 'react'

  export interface ComposableMapProps extends React.SVGAttributes<SVGSVGElement> {
    projection?: string | ((...args: any[]) => any)
    projectionConfig?: Record<string, any>
    width?: number
    height?: number
  }

  export const ComposableMap: React.FC<ComposableMapProps>
  export const Geographies: React.FC<any>
  export const Geography: React.FC<any>
  export const ZoomableGroup: React.FC<any>
  export const Marker: React.FC<any>
  export const Sphere: React.FC<any>
  export const Graticule: React.FC<any>
  export const Line: React.FC<any>
}

declare module 'analytics' {
  const Analytics: any
  export default Analytics
}

declare module 'topojson-client' {
  export function feature(topology: any, object: any): any
  export function mesh(topology: any, object?: any, filter?: any): any
}

declare module 'jspreadsheet-ce' {
  const jspreadsheet: any
  export default jspreadsheet
}

declare module 'jsuites' {
  const jSuites: any
  export default jSuites
}

declare module '@payloadcms/admin-bar' {
  import * as React from 'react'
  export type PayloadMeUser = any
  export interface PayloadAdminBarProps {
    adminPath?: string
    collection?: string
    id?: string | number
    preview?: boolean
    cmsURL?: string
    style?: React.CSSProperties
    className?: string
    [key: string]: any
  }
  export const PayloadAdminBar: React.FC<PayloadAdminBarProps>
  export const AdminBar: React.FC<PayloadAdminBarProps>
}

declare module '@/app/(frontend)/not-found' {
  const NotFound: any
  export default NotFound
}

declare module 'geist/font/mono' {
  export const GeistMono: {
    variable: string
    className: string
  }
}

declare module 'geist/font/sans' {
  export const GeistSans: {
    variable: string
    className: string
  }
}

declare module '@payloadcms/live-preview-react' {
  export const RefreshRouteOnSave: any
}

declare module '@payloadcms/next/withPayload' {
  import type { NextConfig } from 'next'
  export function withPayload(
    nextConfig?: NextConfig,
    options?: {
      devBundleServerPackages?: boolean
    },
  ): NextConfig
  export default withPayload
}

declare module 'lucide-react/dist/esm/dynamicIconImports.mjs' {
  import type * as React from 'react'
  const dynamicIconImports: Record<
    string,
    () => Promise<{
      default: React.ComponentType<{ className?: string; style?: React.CSSProperties }>
    }>
  >
  export default dynamicIconImports
}



