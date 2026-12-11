import type { NextConfig } from "next";
import { curriculumList, pathHref } from "./lib/path/data";
import { learningPaths } from "./lib/path/paths";

const nextConfig: NextConfig = {
  /* config options here */
  async redirects() {
    const windows = pathHref("windows-administration");
    const sim = `${windows}/windows-server-infrastructure/windows-server-deployment/build-a-windows-server`;
    const pathSlugs = new Set(learningPaths.map((path) => path.slug));
    const phaseRedirects = curriculumList().flatMap((curriculum) =>
      curriculum.phases
        .filter((phase) => !pathSlugs.has(phase.slug))
        .flatMap((phase) => [
          { source: `/path/${phase.slug}`, destination: `${pathHref(curriculum.slug)}?phase=${phase.slug}`, permanent: false as const },
          {
            source: `/path/${phase.slug}/:path*`,
            destination: `${pathHref(curriculum.slug)}/${phase.slug}/:path*`,
            permanent: false as const,
          },
        ]),
    );
    const oldDomains = [
      "it-fundamentals",
      "networking",
      "identity-and-active-directory",
      "security-operations",
      "advanced",
    ].filter((slug) => !pathSlugs.has(slug));
    return [
      { source: "/path", has: [{ type: "query", key: "phase" }], destination: windows, permanent: false },
      { source: "/path/windows-administration/build-a-windows-server", destination: sim, permanent: false },
      { source: "/path/windows-administration/build-a-windows-server/:path*", destination: sim, permanent: false },
      ...phaseRedirects,
      ...oldDomains.flatMap((slug) => [
        { source: `/path/${slug}`, destination: windows, permanent: false },
        { source: `/path/${slug}/:path*`, destination: windows, permanent: false },
      ]),
      { source: "/jobs", destination: "/path", permanent: false },
      { source: "/career-match", destination: "/path", permanent: false },
      { source: "/career-insights", destination: "/path", permanent: false },
      { source: "/pathways", destination: "/path", permanent: false },
      { source: "/pathways/:path*", destination: "/path", permanent: false },
      { source: "/labs", destination: "/path", permanent: false },
      { source: "/labs/:path*", destination: "/path", permanent: false },
      { source: "/progress", destination: "/path", permanent: false },
      { source: "/careers", destination: "/path", permanent: false },
      { source: "/careers/:path*", destination: "/path", permanent: false },
      { source: "/assessment", destination: "/path", permanent: false },
      { source: "/training", destination: "/path", permanent: false },
      { source: "/demonstrate", destination: "/path", permanent: false },
      { source: "/interviews", destination: "/interview-academy", permanent: false },
      { source: "/interviews/:path*", destination: "/interview-academy", permanent: false },
      { source: "/how-it-works", destination: "/", permanent: false },
      { source: "/pricing", destination: "/", permanent: false },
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
