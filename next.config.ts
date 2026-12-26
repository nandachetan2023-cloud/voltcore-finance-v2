import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
  // Pin the project root. Without this, Turbopack can resolve CSS imports from
  // the parent folder ("Can't resolve 'tailwindcss'") and the dev server dies.
  turbopack: {
    root: process.cwd(),
  },
  // Performance optimizations
  compress: true,
  poweredByHeader: false,
  generateEtags: true,
  // Optimize images
  images: {
    formats: ['image/webp', 'image/avif'],
    minimumCacheTTL: 60,
  },
  // Experimental features for better performance
  experimental: {
    // src/proxy.ts makes Next buffer request bodies, cut off at 10 MB by default:
    // too small for a 10 MB attachment plus its form fields.
    proxyClientMaxBodySize: '50mb',
    // Tree-shake heavy barrel packages so each lazy-loaded module only pulls the
    // icons/components/helpers it actually uses (smaller per-route JS chunks).
    optimizePackageImports: [
      'lucide-react',
      '@prisma/client',
      'recharts',
      'date-fns',
    ],
  },
};

export default nextConfig;
