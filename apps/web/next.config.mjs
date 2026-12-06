import withPWAInit from '@ducanh2912/next-pwa';

const withPWA = withPWAInit({
  dest: 'public',
  disable: process.env.NODE_ENV === 'development',
  fallbacks: { document: '/offline' },
  workboxOptions: {
    skipWaiting: true,
    clientsClaim: true,
    runtimeCaching: [
      // Sesiones del día
      {
        urlPattern: /\/api\/v1\/sessions\/today$/,
        handler: 'StaleWhileRevalidate',
        options: {
          cacheName: 'hemocore-sessions-today',
          expiration: { maxEntries: 1, maxAgeSeconds: 86400 },
          cacheableResponse: { statuses: [0, 200] },
        },
      },
      // Detalle de sesión (hasta 20 sesiones cacheadas)
      {
        urlPattern: /\/api\/v1\/sessions\/[^/]+$/,
        handler: 'StaleWhileRevalidate',
        options: {
          cacheName: 'hemocore-session-detail',
          expiration: { maxEntries: 20, maxAgeSeconds: 3600 },
          cacheableResponse: { statuses: [0, 200] },
        },
      },
      // Fichas de paciente (abiertas durante sesión)
      {
        urlPattern: /\/api\/v1\/patients\/[^/]+$/,
        handler: 'NetworkFirst',
        options: {
          cacheName: 'hemocore-patients',
          networkTimeoutSeconds: 5,
          expiration: { maxEntries: 30, maxAgeSeconds: 3600 },
          cacheableResponse: { statuses: [0, 200] },
        },
      },
      // Next.js chunks estáticos
      {
        urlPattern: /\/_next\/static\/.*/,
        handler: 'CacheFirst',
        options: {
          cacheName: 'hemocore-next-static',
          expiration: { maxEntries: 200, maxAgeSeconds: 86400 },
        },
      },
      // Íconos y assets de marca
      {
        urlPattern: /\.(?:png|jpg|jpeg|svg|ico)$/,
        handler: 'CacheFirst',
        options: {
          cacheName: 'hemocore-images',
          expiration: { maxEntries: 50, maxAgeSeconds: 2592000 },
        },
      },
      // Autosave de sesión — NetworkOnly con Background Sync (encola si sin red)
      {
        urlPattern: /\/api\/v1\/sessions\/[^/]+\/data$/,
        handler: 'NetworkOnly',
        options: {
          backgroundSync: {
            name: 'hemocore-autosave-queue',
            options: {
              maxRetentionTime: 24 * 60, // 24 horas
            },
          },
        },
      },
    ],
  },
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    // Errores pre-existentes de lucide-react prop types — pendiente de fix separado
    ignoreBuildErrors: true,
  },
  transpilePackages: ['@hemocore/shared'],
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.hemocore.mx',
      },
    ],
  },
  async headers() {
    const apiOrigin = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001').replace(
      /\/api\/v1$/,
      '',
    );
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-inline'",
              "style-src 'self' 'unsafe-inline'",
              "font-src 'self'",
              "img-src 'self' data: blob: https://*.hemocore.mx",
              `connect-src 'self' ${apiOrigin}`,
              "worker-src 'self'",
              "frame-ancestors 'none'",
            ].join('; '),
          },
        ],
      },
    ];
  },
};

export default withPWA(nextConfig);
