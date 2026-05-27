import { headers } from "next/headers";
import type { ServerRouter } from "@repo/trpc/client";
import { createTRPCProxyClient, httpBatchLink } from "@repo/trpc/client";

const API_BASE = process.env.API_URL ?? "http://localhost:8000";

/**
 * Per-request tRPC client for React Server Components. It calls the API
 * directly (absolute URL) and forwards the incoming auth cookie so that
 * server-rendered reads are authenticated as the current user.
 *
 * Reading `headers()` opts the calling page into dynamic rendering. That's
 * the correct behaviour for any view whose response depends on the signed-in
 * user. For public, cacheable views (e.g., the form runner under /f/[slug])
 * use `createPublicServerApi` instead.
 */
export async function createServerApi() {
  const incoming = await headers();
  const cookie = incoming.get("cookie") ?? "";
  return createTRPCProxyClient<ServerRouter>({
    links: [
      httpBatchLink({
        url: `${API_BASE}/trpc`,
        fetch(url, options) {
          return fetch(url, {
            ...options,
            headers: {
              ...(options?.headers as Record<string, string> | undefined),
              cookie,
            },
            cache: "no-store",
          });
        },
      }),
    ],
  });
}

/**
 * Public, cacheable tRPC client for RSC pages that don't read user context.
 * Does NOT touch `headers()` — that's what lets Next keep the calling page
 * static (or ISR-revalidated, when the page sets `revalidate`). Pass `tags`
 * so individual entries can be invalidated by `revalidateTag` when the
 * underlying form changes.
 */
export function createPublicServerApi(opts: {
  revalidate?: number | false;
  tags?: string[];
}) {
  return createTRPCProxyClient<ServerRouter>({
    links: [
      httpBatchLink({
        url: `${API_BASE}/trpc`,
        fetch(url, options) {
          return fetch(url, {
            ...options,
            next: {
              revalidate: opts.revalidate,
              tags: opts.tags,
            },
          });
        },
      }),
    ],
  });
}
