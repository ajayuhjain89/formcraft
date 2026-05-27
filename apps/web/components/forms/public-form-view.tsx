"use client";

import { useState } from "react";
import { Lock, Loader2 } from "lucide-react";
import { getTheme } from "@repo/forms";
import type { RouterOutputs } from "@repo/trpc/client";
import { trpc } from "~/trpc/client";
import { FormRunner } from "~/components/forms/form-runner";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";

type PublicForm = RouterOutputs["public"]["getForm"];

export function PublicFormView({ initialForm }: { initialForm: PublicForm }) {
  const [form, setForm] = useState(initialForm);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const verify = trpc.public.verifyPassword.useMutation();
  const theme = getTheme(form.theme);

  if (!form.passwordRequired) {
    return <FormRunner form={form} />;
  }

  const onUnlock = async () => {
    setError(null);
    try {
      const unlocked = await verify.mutateAsync({ slug: form.slug, password });
      setForm(unlocked);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Incorrect password");
    }
  };

  return (
    <div
      className="flex min-h-screen items-center justify-center px-4"
      style={{
        background: theme.backgroundStyle ?? theme.colors.background,
        color: theme.colors.foreground,
        fontFamily: theme.font,
      }}
    >
      <div
        className="w-full max-w-sm space-y-4 rounded-xl border p-6 text-center"
        style={{ borderColor: theme.colors.border, background: theme.colors.card }}
      >
        <div
          className="mx-auto flex size-12 items-center justify-center rounded-full"
          style={{ background: `${theme.colors.primary}1a` }}
        >
          <Lock className="size-5" style={{ color: theme.colors.primary }} />
        </div>
        <div>
          <h1 className="text-lg font-semibold">{form.title}</h1>
          <p className="text-sm opacity-70">This form is password protected.</p>
        </div>
        <Input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && onUnlock()}
          placeholder="Enter password"
          style={{ borderColor: theme.colors.border }}
        />
        {error && <p className="text-sm font-medium text-red-500">{error}</p>}
        <Button
          className="w-full"
          onClick={onUnlock}
          disabled={verify.isPending || !password}
          style={{ background: theme.colors.primary, color: theme.colors.primaryForeground }}
        >
          {verify.isPending && <Loader2 className="size-4 animate-spin" />}
          Unlock
        </Button>
      </div>
    </div>
  );
}
