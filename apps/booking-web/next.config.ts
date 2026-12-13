import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1"],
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
