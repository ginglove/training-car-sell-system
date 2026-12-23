import path from 'path';

// Shown as a hint on the login/register pages; must match getSandboxOTP() in src/lib/mock/otp.ts
const sandboxOtp =
  process.env.MOCK_OTP_CODE || (process.env.NODE_ENV === 'production' ? '' : '888888');

const portalPages = 'audit-logs|config|crm|dashboard|inventory|refunds|transfers|users';

/** @type {import('next').NextConfig} */
const nextConfig = {
  optimizeFonts: false,
  env: { NEXT_PUBLIC_SANDBOX_OTP: sandboxOtp },
  // Portal pages used to be served without the /portal prefix
  async redirects() {
    return [{ source: `/:page(${portalPages})`, destination: '/portal/:page', permanent: false }];
  },
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'images.unsplash.com' },
      { protocol: 'https', hostname: '**.unsplash.com' },
      { protocol: 'https', hostname: 'placehold.co' },
      { protocol: 'https', hostname: '**.placeholder.com' },
    ],
  },
  experimental: {
    serverActions: {
      bodySizeLimit: '2mb',
    },
  },
  webpack: (config) => {
    config.resolve.alias['@'] = path.resolve(process.cwd(), 'src');
    return config;
  },
};

export default nextConfig;
