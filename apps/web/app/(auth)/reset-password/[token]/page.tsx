"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
 * Set a new password using a reset token from the URL. On success the
 * server returns a fresh session (the user is signed in immediately) and
 * all prior sessions are revoked server-side, so a stolen cookie on another
 * device stops working the moment the password rotates.
 */
const schema = z
  .object({
    password: z.string().min(8, "At least 8 characters"),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, {
    message: "Passwords don't match",
    path: ["confirm"],
  });
type Values = z.infer<typeof schema>;

export default function ResetPasswordPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const router = useRouter();
  const utils = trpc.useUtils();
  const reset = trpc.auth.resetPassword.useMutation();
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { password: "", confirm: "" },
  });
  const [linkError, setLinkError] = useState<string | null>(null);

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await reset.mutateAsync({ token, password: values.password });
      await utils.auth.me.invalidate();
      toast.success("Password reset. You're signed in.");
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setLinkError(err instanceof Error ? err.message : "Reset failed.");
    }
  });

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold tracking-tight">Set a new password</h1>
        <p className="text-muted-foreground text-sm">Make it at least 8 characters.</p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="password">New password</Label>
        <Input
          id="password"
          type="password"
          placeholder="••••••••"
          autoComplete="new-password"
          {...form.register("password")}
        />
        {form.formState.errors.password && (
          <p className="text-destructive text-sm">{form.formState.errors.password.message}</p>
        )}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="confirm">Confirm new password</Label>
        <Input
          id="confirm"
          type="password"
          placeholder="••••••••"
          autoComplete="new-password"
          {...form.register("confirm")}
        />
        {form.formState.errors.confirm && (
          <p className="text-destructive text-sm">{form.formState.errors.confirm.message}</p>
        )}
      </div>
      {linkError && <p className="text-destructive text-sm">{linkError}</p>}
      <Button type="submit" className="w-full" disabled={reset.isPending}>
        {reset.isPending && <Loader2 className="size-4 animate-spin" />}
        Reset password
      </Button>
      <p className="text-muted-foreground text-center text-sm">
        <Link
          href="/login"
          className="text-foreground font-medium underline-offset-4 hover:underline"
        >
          Back to sign in
        </Link>
      </p>
    </form>
  );
}
