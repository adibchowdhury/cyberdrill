import type { NextConfig } from "next";
import { curriculumList, pathHref } from "./lib/path/data";
import { learningPaths } from "./lib/path/paths";

// Headers that cannot break a page. The CSP lists only directives that block
// clickjacking, plugin content, <base> tag injection and form posts to other
// sites. It has no script-src or connect-src: Next.js inline scripts, the 3D
// scenes and the /hq GitHub fetches would need a nonce-based policy tested in a
// browser first.
const securityHeaders = [
  {
    key: "Content-Security-Policy",
    value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'",
  },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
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
