"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Loader2, XCircle } from "lucide-react";
import { trpc } from "~/trpc/client";

/**
 * Google OAuth callback landing page. Google redirects the user here with
 * `?code=...&state=...` after they consent. We POST those values to
 * `auth.googleCallback`, which:
 *   - verifies the state cookie matches `state` (CSRF defense)
 *   - exchanges the code for tokens, verifies the id_token's audience
 *   - upserts the user, creates a session, sets the cookie
 *
 * A `ran` ref prevents React 19 / Strict Mode double-effects from
 * consuming the (single-use) auth code twice. On success we land on the
 * dashboard; on failure we surface the error and let the user retry.
 *
 * Wrapped in <Suspense> because `useSearchParams()` opts the calling
 * component out of static prerender — without the boundary the build
 * fails the "missing-suspense-with-csr-bailout" guard.
 */
export default function GoogleCallbackPage() {
  return (
    <Suspense fallback={<CallbackPending />}>
      <GoogleCallbackInner />
    </Suspense>
  );
}

function CallbackPending() {
  return (
    <div className="space-y-6 text-center">
      <Loader2 className="text-muted-foreground mx-auto size-7 animate-spin" />
      <p className="text-muted-foreground text-sm">Finishing sign-in with Google…</p>
    </div>
  );
}

function GoogleCallbackInner() {
  const router = useRouter();
  const params = useSearchParams();
  const code = params.get("code");
  const state = params.get("state");
  const oauthError = params.get("error");

  const utils = trpc.useUtils();
  const callback = trpc.auth.googleCallback.useMutation();
  const [error, setError] = useState<string | null>(oauthError ? `Google: ${oauthError}` : null);
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    if (!code || !state) {
      if (!error) setError("Missing code or state — restart the sign-in flow.");
      return;
    }
    callback
      .mutateAsync({ code, state })
      .then(async () => {
        await utils.auth.me.invalidate();
        router.replace("/dashboard");
        router.refresh();
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "Google sign-in failed.");
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, state]);

  if (error) {
    return (
      <div className="space-y-4 text-center">
        <XCircle className="text-destructive mx-auto size-9" />
        <div className="space-y-1.5">
          <h1 className="text-xl font-semibold tracking-tight">We couldn&apos;t sign you in</h1>
          <p className="text-muted-foreground text-sm">{error}</p>
        </div>
        <Link
          href="/login"
          className="text-foreground inline-block text-sm font-medium underline-offset-4 hover:underline"
        >
          Back to sign in
        </Link>
      </div>
    );
  }
  return (
    <div className="space-y-6 text-center">
      <Loader2 className="text-muted-foreground mx-auto size-7 animate-spin" />
      <p className="text-muted-foreground text-sm">Finishing sign-in with Google…</p>
    </div>
  );
}
