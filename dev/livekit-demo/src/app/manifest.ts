import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Asaas Foundation',
    short_name: 'Asaas',
    description: 'A professional Asaas foundation for your next project.',
    start_url: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#000000',
    icons: [
      {
        src: '/icon-bunyaan.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/icon-bunyaan.png',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
  }
}
