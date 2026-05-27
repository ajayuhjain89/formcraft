import { logger } from "@repo/logger";
import { env } from "../env";

/**
 * Cross-process cache revalidation: ping the Next.js web app's
 * `/api/internal/revalidate` endpoint when something the public form
 * runner caches changes (form publish/unpublish/edit/delete). The web
 * app then calls `revalidateTag(form:<slug>)`, which flushes the ISR
 * cache for that exact form across all replicas.
 *
 * Fire-and-forget: a failure here only means the public viewer sees
 * stale content until the 60-second TTL kicks in. We log the warning
 * but never propagate the error to the originating mutation. The
 * function is a no-op when `PUBLIC_APP_URL` or `REVALIDATE_TOKEN` is
 * unset, so dev still works without configuring the secret.
 */
export async function revalidateFormCache(slug: string): Promise<void> {
  if (!env.PUBLIC_APP_URL || !env.REVALIDATE_TOKEN) return;
  const url = `${env.PUBLIC_APP_URL.replace(/\/$/, "")}/api/internal/revalidate?slug=${encodeURIComponent(slug)}`;
  try {
    // Short timeout so a hung web app can't slow down the originating
    // mutation. The AbortSignal cuts off after 2 seconds — the user's
    // PATCH/POST has already succeeded by the time we get here.
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), 2000);
    const res = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${env.REVALIDATE_TOKEN}` },
      signal: ac.signal,
    }).finally(() => clearTimeout(timer));
    if (!res.ok) {
      logger.warn("revalidate.non_ok", { slug, status: res.status });
    }
  } catch (err) {
    logger.warn("revalidate.failed", {
      slug,
      err_message: err instanceof Error ? err.message : String(err),
    });
  }
}
