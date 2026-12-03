import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Lic. Mauro Gómez - Calculadora Nutricional',
    short_name: 'Nutri Mauro',
    description: 'Calculadora de raciones inteligente y evaluación de planes alimentarios para pacientes.',
    start_url: '/dashboard',
    display: 'standalone',
    background_color: '#0C1C30',
    theme_color: '#0C1C30',
    orientation: 'portrait',
    icons: [
      {
        src: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}

