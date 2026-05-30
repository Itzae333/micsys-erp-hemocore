/** @type {import('next').NextConfig} */
const config = {
  transpilePackages: ['@hemocore/shared'],
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.hemocore.mx',
      },
    ],
  },
};

export default config;