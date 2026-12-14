import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1"],
  experimental: {
    // Vercel restores .next/cache from the previous deployment. Since Next 16.3
    // Turbopack also persists its task graph there for `next build`, and the
    // restored graph made every production build panic inside Turbopack
    // ("Strongly consistent read of non-root task"). Builds take ~15 s cold,
    // so the warm cache is not worth a broken deploy.
    turbopackFileSystemCacheForBuild: false,
  },
  async redirects() {
    return [
      {
        // Legacy shared links: /?slug=anna-nails -> /anna-nails. Other query
        // parameters (for example ?demo=1) are kept by Next.js. "privacy" is
        // a real page, so a master with that slug keeps the query form.
        destination: "/:slug",
        has: [
          {
            key: "slug",
            type: "query",
            value: "(?<slug>(?!privacy$)[A-Za-z0-9-]{1,100})",
          },
        ],
        permanent: false,
        source: "/",
      },
    ];
  },
};

export default nextConfig;
