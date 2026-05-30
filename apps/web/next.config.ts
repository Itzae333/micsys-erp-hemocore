import type { NextConfig } from 'next';

const config: NextConfig = {
  transpilePackages: ['@hemocore/shared'],
  images: {
    remotePatterns: [{ protocol: 'https', hostname: '*.hemocore.mx' }],
  },
};

export default config;
