"use client";

import { use, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Loader2, CheckCircle2, XCircle } from "lucide-react";
import { trpc } from "~/trpc/client";

/**
 * Email verification landing page. The token comes from the URL; we POST it
 * to `auth.verifyEmail` exactly once on mount. A ref guards against React
 * 19 / Strict Mode double-invoking the effect so the same single-use token
 * isn't consumed twice (the second call would 410 with "invalid or expired").
 */
export default function VerifyEmailPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const verify = trpc.auth.verifyEmail.useMutation();
  const utils = trpc.useUtils();
  const [state, setState] = useState<"verifying" | "ok" | "error">("verifying");
  const [message, setMessage] = useState<string>("");
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    verify
      .mutateAsync({ token })
      .then(async () => {
        await utils.auth.me.invalidate();
        setState("ok");
      })
      .catch((err: unknown) => {
        setState("error");
        setMessage(err instanceof Error ? err.message : "Verification failed.");
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  return (
    <div className="space-y-6 text-center">
      {state === "verifying" && (
        <>
          <Loader2 className="text-muted-foreground mx-auto size-7 animate-spin" />
          <p className="text-muted-foreground text-sm">Confirming your email…</p>
        </>
      )}
      {state === "ok" && (
        <>
          <CheckCircle2 className="text-brand mx-auto size-9" />
          <div className="space-y-1.5">
            <h1 className="text-xl font-semibold tracking-tight">Email confirmed</h1>
            <p className="text-muted-foreground text-sm">
              Thanks — your account is fully set up.
            </p>
          </div>
          <Link
            href="/dashboard"
            className="text-brand inline-block text-sm font-medium underline-offset-4 hover:underline"
          >
            Continue to dashboard →
          </Link>
        </>
      )}
      {state === "error" && (
        <>
          <XCircle className="text-destructive mx-auto size-9" />
          <div className="space-y-1.5">
            <h1 className="text-xl font-semibold tracking-tight">This link can&apos;t be used</h1>
            <p className="text-muted-foreground text-sm">
              {message || "The link is invalid or has expired."}
            </p>
          </div>
          <Link
            href="/login"
            className="text-foreground inline-block text-sm font-medium underline-offset-4 hover:underline"
          >
            Back to sign in
          </Link>
        </>
      )}
    </div>
  );
}
