const API_URL = process.env.API_URL ?? "http://localhost:8000";
const isProd = process.env.NODE_ENV === "production";

/**
 * Defense-in-depth security headers shipped on every response. CSP is
 * intentionally permissive on `'unsafe-inline'` for scripts and styles —
 * Next.js's runtime injects inline scripts and framer-motion + Tailwind
 * v4 emit inline styles. A future hardening pass should generate per-
 * request nonces via middleware and drop `unsafe-inline`; tracked
 * separately so the rest of the protections can land now.
 */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-DNS-Prefetch-Control", value: "on" },
  {
    key: "Permissions-Policy",
    value:
      "accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=()",
  },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https:",
      "font-src 'self' data:",
      "connect-src 'self'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; "),
  },
];
if (isProd) {
  securityHeaders.push({
    key: "Strict-Transport-Security",
    value: "max-age=31536000; includeSubDomains",
  });
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  // A small safety net for transient prerender hiccups during parallel builds.
  // (The earlier hard null-React prerender crash was NOT a Next bug — it was
  // `NODE_ENV` pinned to "development" in .env leaking into `next build` via
  // `dotenv -- turbo build`, forcing a dev React bundle. Removed; see .env.example.)
  experimental: {
    staticGenerationRetryCount: 3,
  },
  // Proxy API traffic so the browser stays same-origin with the web app.
  // This keeps the session cookie first-party (no SameSite=None needed).
  async rewrites() {
    return [
      { source: "/trpc/:path*", destination: `${API_URL}/trpc/:path*` },
      { source: "/api/:path*", destination: `${API_URL}/api/:path*` },
      { source: "/openapi.json", destination: `${API_URL}/openapi.json` },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
