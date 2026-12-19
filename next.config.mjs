/** @type {import('next').NextConfig} */
const r2PublicPatterns = [];
try {
  if (process.env.R2_PUBLIC_URL) {
    const parsed = new URL(process.env.R2_PUBLIC_URL);
    if (parsed.hostname && !parsed.hostname.endsWith(".r2.dev")) {
      r2PublicPatterns.push({
        protocol: "https",
        hostname: parsed.hostname,
      });
    }
  }
} catch {}

const nextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.pexels.com",
        pathname: "/photos/**",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "*.public.blob.vercel-storage.com",
      },
      {
        protocol: "https",
        hostname: "*.r2.dev",
      },
      ...r2PublicPatterns,
    ],
    formats: ["image/avif", "image/webp"],
    qualities: [70, 75, 80, 90],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    minimumCacheTTL: 60 * 60 * 24 * 30, // 30 days
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
