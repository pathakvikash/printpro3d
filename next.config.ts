import type { NextConfig } from "next";

// Clickjacking and sniffing guards for every route. frame-ancestors only: a full CSP could break the inline theme script and three.js.
export const securityHeaders = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  serverExternalPackages: ["three"],
  // safety net for slow build machines (default 60 s per page); prerender no longer runs CSG, see routeBundles.test.ts
  staticPageGenerationTimeout: 180,
  // /api/orders reads the printable kit part STLs from public/ to price them: bundle only those (not the view-only assembled.stl or finished-* photos)
  outputFileTracingIncludes: { "/api/orders": ["./public/models/kits/**/*.stl"] },
  outputFileTracingExcludes: { "/api/orders": ["./public/models/kits/**/assembled.stl", "./public/models/kits/**/finished-*"] },
  // Build lives inside the Playground (/playground?mode=build). Next merges the request's query string (example, sim, step, prompt, from) into these destinations.
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  async redirects() {
    return [
      { source: "/build", destination: "/playground?mode=build", permanent: false },
      { source: "/draw", destination: "/playground?mode=build", permanent: false },
      // old landing links /?start=<step>: the home page is static now, so these are redirects (the query string is carried over)
      ...Object.entries({ file: "/quote", idea: "/request", ai: "/ai", design: "/playground?mode=build", shop: "/shop", build: "/playground?mode=build", track: "/track" }).map(([step, destination]) => (
        { source: "/", has: [{ type: "query" as const, key: "start", value: step }], destination, permanent: false }
      )),
      // /ai is the "Build with AI" chat page (header and floating AI buttons open the same chat as a panel)
    ];
  },
};

export default nextConfig;
