import type { MetadataRoute } from "next";

const SITE_URL = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

/**
 * Robots policy. Allows the marketing surface, explore, and templates to be
 * indexed; blocks the authenticated dashboard and individual public form
 * URLs (creators decide for themselves whether to share, so we don't bring
 * search-engine traffic to a form the creator may not want indexed).
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/explore", "/pricing", "/templates", "/login", "/register"],
        disallow: ["/dashboard", "/forms", "/admin", "/settings", "/f/"],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
