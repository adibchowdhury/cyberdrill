import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  async redirects() {
    return [
      { source: "/jobs", destination: "/careers", permanent: false },
      { source: "/career-match", destination: "/careers/match", permanent: false },
      { source: "/career-insights", destination: "/careers/insights", permanent: false },
      { source: "/pathways", destination: "/careers", permanent: false },
      { source: "/pathways/:path*", destination: "/careers", permanent: false },
      { source: "/labs", destination: "/careers", permanent: false },
      { source: "/labs/:path*", destination: "/careers", permanent: false },
      { source: "/progress", destination: "/careers", permanent: false },
    ];
  },
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
