"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { trpc } from "~/trpc/client";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";

/**
 * Sign-up confirmation. The /register form stages the new account on the
 * server (email + name + password) and routes here with the email as a query
 * param. The user enters the 6-digit code we emailed; on success the user
 * record is created and a session is started.
 *
 * This page is sign-up only — there is no passwordless sign-in path. Existing
 * users are routed back to /login. Wrapped in <Suspense> because
 * `useSearchParams()` opts the component out of static prerender.
 */

const codeSchema = z.object({
  code: z.string().regex(/^\d{6}$/, "Codes are 6 digits"),
});
type CodeValues = z.infer<typeof codeSchema>;

export default function OtpPage() {
  return (
    <Suspense fallback={<Pending />}>
      <OtpInner />
    </Suspense>
  );
}

function Pending() {
  return (
    <div className="space-y-6 text-center">
      <Loader2 className="text-muted-foreground mx-auto size-7 animate-spin" />
    </div>
  );
}

function OtpInner() {
  const router = useRouter();
  const params = useSearchParams();
  const email = params.get("email") ?? "";

  const utils = trpc.useUtils();
  const verify = trpc.auth.verifyRegistration.useMutation();

  const form = useForm<CodeValues>({
    resolver: zodResolver(codeSchema),
    defaultValues: { code: "" },
  });

  // Defensive — someone landed here without the email param (e.g. direct
  // navigation). Route them to register since there's no pending state to
  // verify against.
  if (!email) {
    return (
      <div className="space-y-4 text-center">
        <h1 className="text-xl font-semibold tracking-tight">No sign-up in progress</h1>
        <p className="text-muted-foreground text-sm">
          Start sign-up so we can email you a code.
        </p>
        <Link
          href="/register"
          className="text-foreground inline-block text-sm font-medium underline-offset-4 hover:underline"
        >
          Create an account →
        </Link>
      </div>
    );
  }

  const onVerify = form.handleSubmit(async (values) => {
    try {
      await verify.mutateAsync({ email, code: values.code });
      await utils.auth.me.invalidate();
      toast.success("Account created. Welcome!");
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Verification failed";
      // CONFLICT means the email is already taken — send the user to /login
      // instead of letting them retype the same code endlessly. The error
      // shape from tRPC v11 carries `data.code` on the error object.
      const code = (err as { data?: { code?: string } } | null)?.data?.code;
      if (code === "CONFLICT") {
        toast.error("That email is already registered. Sign in instead.");
        router.push("/login");
        return;
      }
      form.setError("code", { message });
    }
  });

  return (
    <form onSubmit={onVerify} className="space-y-4">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold tracking-tight">Confirm your email</h1>
        <p className="text-muted-foreground text-sm">
          We sent a 6-digit code to <span className="text-foreground font-medium">{email}</span>.
          Codes expire in 10 minutes.
        </p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="code">Code</Label>
        <Input
          id="code"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          placeholder="123456"
          className="font-mono text-lg tracking-[0.4em]"
          {...form.register("code")}
        />
        {form.formState.errors.code && (
          <p className="text-destructive text-sm">{form.formState.errors.code.message}</p>
        )}
      </div>
      <Button type="submit" className="w-full" disabled={verify.isPending}>
        {verify.isPending && <Loader2 className="size-4 animate-spin" />}
        Confirm and sign in
      </Button>
      <div className="text-muted-foreground flex items-center justify-between text-sm">
        <Link
          href="/register"
          className="hover:text-foreground underline-offset-4 hover:underline"
        >
          Use a different email
        </Link>
        <button
          type="button"
          onClick={() => {
            // Re-send requires the password too, which we don't have here;
            // route back to /register so the user re-enters their details.
            toast.message("Enter your details again to receive a new code.");
            router.push("/register");
          }}
          className="hover:text-foreground underline-offset-4 hover:underline"
        >
          Send a new code
        </button>
      </div>
    </form>
  );
}
