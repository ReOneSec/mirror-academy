import type { MetadataRoute } from 'next';

/** Lets Android "Install app" put Mirror Academy on the home screen like an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Mirror Academy, Berhampore',
    short_name: 'Mirror Academy',
    description: 'Notices, exam dates, articles and registration for Mirror Academy, Berhampore.',
    id: '/',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#0d1b3e',
    theme_color: '#0d1b3e',
    lang: 'en',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
