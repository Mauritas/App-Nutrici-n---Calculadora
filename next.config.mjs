const isDev = process.env.NODE_ENV === 'development';

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  ...(isDev ? { allowedDevOrigins: ['192.168.100.12', 'localhost'] } : {}),
  experimental: {
    serverActions: {
      bodySizeLimit: '4mb',
      ...(isDev
        ? {
            allowedOrigins: ['localhost:3000', '192.168.100.12:3000'],
          }
        : process.env.ALLOWED_ACTION_ORIGINS
          ? {
              allowedOrigins: process.env.ALLOWED_ACTION_ORIGINS.split(',')
                .map((s) => s.trim())
                .filter(Boolean),
            }
          : {}),
    },
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
          { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
};

export default nextConfig;
