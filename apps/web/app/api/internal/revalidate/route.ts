import { revalidateTag } from "next/cache";
import type { NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";

/**
 * Internal webhook the API server posts to when a form's content changes.
 * Flushes the ISR cache for `form:<slug>` so the next visitor sees fresh
 * content even within the 60-second TTL window.
 *
 * Authentication is a shared bearer token (`REVALIDATE_TOKEN`) compared
 * in constant time so a probing attacker can't enumerate it via timing.
 * Unauthenticated calls return 401 with no detail.
 *
 * Returns 200 with `{ revalidated: true }` on success — the API doesn't
 * actually wait on the response (fire-and-forget) but a status code helps
 * during manual debugging.
 */
export const dynamic = "force-dynamic";

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  return timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

export async function POST(req: NextRequest) {
  const token = process.env.REVALIDATE_TOKEN;
  if (!token) {
    // Without a configured token, this route is a no-op — refuse rather
    // than silently revalidate so a misconfigured deploy doesn't open up
    // an unauthenticated cache-buster.
    return Response.json({ error: "revalidation_disabled" }, { status: 503 });
  }
  const auth = req.headers.get("authorization") ?? "";
  const presented = auth.startsWith("Bearer ") ? auth.slice("Bearer ".length) : "";
  if (!presented || !safeEqual(presented, token)) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const slug = req.nextUrl.searchParams.get("slug");
  if (!slug) {
    return Response.json({ error: "missing_slug" }, { status: 400 });
  }
  // Next 16's revalidateTag requires a cache-life profile. "default" uses
  // the same TTL the original fetch declared (we set 60s on /f/[slug]),
  // which is exactly the behavior we want — flush now, next visitor sees
  // fresh content, subsequent visitors hit cache again until the next
  // mutation.
  revalidateTag(`form:${slug}`, "default");
  return Response.json({ revalidated: true, tag: `form:${slug}` });
}
