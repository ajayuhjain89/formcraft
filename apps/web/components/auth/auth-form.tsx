"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

import { trpc } from "~/trpc/client";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";

type AuthValues = { fullName?: string; email: string; password: string };

/**
 * Login + register form.
 *   - Sign in: email + password OR Google OAuth (no OTP path).
 *   - Sign up: collects name + email + password, then routes to /otp where the
 *     user enters the emailed 6-digit code that confirms account creation.
 *
 * The Google flow calls `auth.startGoogleSignIn` first so the server can
 * mint a CSRF `state` cookie before redirecting; we deliberately don't
 * link directly to a stateless authorization URL.
 */
export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const isRegister = mode === "register";

  const schema = z
    .object({
      fullName: z.string().max(80).optional(),
      email: z.email("Enter a valid email"),
      password: z
        .string()
        .min(isRegister ? 8 : 1, isRegister ? "At least 8 characters" : "Password is required"),
    })
    .refine((d) => !isRegister || !!d.fullName?.trim(), {
      message: "Name is required",
      path: ["fullName"],
    });

  const form = useForm<AuthValues>({
    resolver: zodResolver(schema),
    defaultValues: { fullName: "", email: "", password: "" },
  });

  const utils = trpc.useUtils();
  const login = trpc.auth.login.useMutation();
  const requestRegistration = trpc.auth.requestRegistration.useMutation();
  const startGoogle = trpc.auth.startGoogleSignIn.useMutation();
  const providers = trpc.auth.getSupportedAuthenticationProviders.useQuery();
  const googleConfigured =
    providers.data?.some((p) => p.provider === "GOOGLE_OAUTH") ?? false;
  const pending =
    form.formState.isSubmitting || login.isPending || requestRegistration.isPending;

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      if (isRegister) {
        // Two-step signup: stage the registration on the server (which emails
        // a 6-digit code) and route to /otp where the user enters it. The
        // user record is created only after the code verifies.
        const result = await requestRegistration.mutateAsync({
          fullName: values.fullName ?? "",
          email: values.email,
          password: values.password,
        });
        toast.success("We emailed you a 6-digit code.");
        router.push(`/otp?email=${encodeURIComponent(result.email)}`);
        return;
      }
      await login.mutateAsync({ email: values.email, password: values.password });
      await utils.auth.me.invalidate();
      toast.success("Welcome back!");
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    }
  });

  const onGoogle = async () => {
    try {
      const { authUrl } = await startGoogle.mutateAsync();
      // Hard navigation — Google's authorization endpoint isn't same-origin
      // and we want the user to leave the SPA cleanly.
      window.location.href = authUrl;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Google sign-in unavailable");
    }
  };

  return (
    <div className="space-y-4">
      {/* Third-party sign-in surface. Rendered before email/password so the
          one-click path is reachable without scrolling on mobile. The OTP
          link sits below the password form because it's a fallback. */}
      {googleConfigured && (
        <>
          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={onGoogle}
            disabled={startGoogle.isPending}
          >
            {startGoogle.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <GoogleMark />
            )}
            Continue with Google
          </Button>
          <div className="flex items-center gap-2">
            <span className="border-rule h-px flex-1 border-t" />
            <span className="text-muted-foreground text-xs uppercase tracking-[0.18em]">
              or with email
            </span>
            <span className="border-rule h-px flex-1 border-t" />
          </div>
        </>
      )}

      <form onSubmit={onSubmit} className="space-y-4">
        {isRegister && (
          <div className="space-y-1.5">
            <Label htmlFor="fullName">Full name</Label>
            <Input id="fullName" placeholder="Ada Lovelace" {...form.register("fullName")} />
            {form.formState.errors.fullName && (
              <p className="text-destructive text-sm">{form.formState.errors.fullName.message}</p>
            )}
          </div>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" placeholder="you@example.com" {...form.register("email")} />
          {form.formState.errors.email && (
            <p className="text-destructive text-sm">{form.formState.errors.email.message}</p>
          )}
        </div>
        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between">
            <Label htmlFor="password">Password</Label>
            {!isRegister && (
              <Link
                href="/forgot-password"
                className="text-muted-foreground hover:text-foreground text-xs underline-offset-4 hover:underline"
              >
                Forgot password?
              </Link>
            )}
          </div>
          <Input
            id="password"
            type="password"
            placeholder="••••••••"
            autoComplete={isRegister ? "new-password" : "current-password"}
            {...form.register("password")}
          />
          {form.formState.errors.password && (
            <p className="text-destructive text-sm">{form.formState.errors.password.message}</p>
          )}
        </div>

        <Button type="submit" className="w-full" disabled={pending}>
          {pending && <Loader2 className="size-4 animate-spin" />}
          {isRegister ? "Continue" : "Sign in"}
        </Button>
      </form>

      <p className="text-muted-foreground text-center text-sm">
        {isRegister ? "Already have an account? " : "New to Formcraft? "}
        <Link
          href={isRegister ? "/login" : "/register"}
          className="text-foreground font-medium underline-offset-4 hover:underline"
        >
          {isRegister ? "Sign in" : "Create an account"}
        </Link>
      </p>
    </div>
  );
}

/** Inline Google "G" mark. SVG kept here so the button has no asset dep. */
function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" aria-hidden>
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.56c2.08-1.92 3.28-4.74 3.28-8.1z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.65l-3.56-2.77c-.98.66-2.24 1.06-3.72 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.11A6.6 6.6 0 0 1 5.48 12c0-.74.13-1.45.36-2.11V7.05H2.18A11 11 0 0 0 1 12c0 1.78.43 3.46 1.18 4.95l3.66-2.84z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.07.56 4.21 1.65l3.16-3.16C17.46 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.05l3.66 2.84C6.71 7.3 9.14 5.38 12 5.38z"
      />
    </svg>
  );
}
