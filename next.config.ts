import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  async redirects() {
    const sim = "/path/windows-server-infrastructure/windows-server-deployment/build-a-windows-server";
    const oldDomains = [
      "it-fundamentals",
      "linux-administration",
      "networking",
      "identity-and-active-directory",
      "security-operations",
      "advanced",
    ];
    return [
      { source: "/path/windows-administration/build-a-windows-server", destination: sim, permanent: false },
      { source: "/path/windows-administration/build-a-windows-server/:path*", destination: sim, permanent: false },
      { source: "/path/windows-administration", destination: "/path", permanent: false },
      { source: "/path/windows-administration/:path*", destination: "/path", permanent: false },
      ...oldDomains.flatMap((slug) => [
        { source: `/path/${slug}`, destination: "/path", permanent: false },
        { source: `/path/${slug}/:path*`, destination: "/path", permanent: false },
      ]),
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
