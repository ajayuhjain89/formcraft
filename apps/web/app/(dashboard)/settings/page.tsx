"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { LogOut, Mail, Monitor, Moon, Smartphone, Sun, X } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "~/trpc/client";
import { PageHeader } from "~/components/dashboard/page-header";
import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import { Skeleton } from "~/components/ui/skeleton";
import { formatRelative } from "~/lib/format";
import { cn } from "~/lib/utils";

const THEMES = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

export default function SettingsPage() {
  const router = useRouter();
  const utils = trpc.useUtils();
  const me = trpc.auth.me.useQuery();
  const { theme, setTheme } = useTheme();
  // next-themes resolves on the client only — gate the selected-state class so
  // SSR and the first client render agree (no hydration warning, no flicker).
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const logout = trpc.auth.logout.useMutation({
    onSuccess: async () => {
      await utils.auth.me.invalidate();
      toast.success("Signed out");
      router.push("/login");
      router.refresh();
    },
  });

  // Active devices: paid for every page visit. Cheap query but skip it when
  // we're still loading `me` (the layout already gates dashboard on auth).
  const sessions = trpc.auth.listSessions.useQuery(undefined, { enabled: !!me.data });
  const revoke = trpc.auth.revokeSession.useMutation({
    onSuccess: () => {
      void utils.auth.listSessions.invalidate();
      toast.success("Session revoked");
    },
    onError: (e) => toast.error(e.message),
  });
  const revokeOthers = trpc.auth.revokeOtherSessions.useMutation({
    onSuccess: ({ revoked }) => {
      void utils.auth.listSessions.invalidate();
      toast.success(
        revoked === 0
          ? "No other active sessions"
          : `Signed out of ${revoked} other ${revoked === 1 ? "device" : "devices"}`,
      );
    },
    onError: (e) => toast.error(e.message),
  });

  const resendVerify = trpc.auth.requestEmailVerification.useMutation({
    onSuccess: ({ sent }) => {
      toast.success(sent ? "Verification email sent" : "Your email is already verified");
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <div>
      <PageHeader kicker="Account" title="Settings" description="Manage your account and preferences." />
      <div className="space-y-6 px-4 pb-16 pt-2 md:px-10">
        <Card className="space-y-4 p-6">
          <p className="kicker">Account</p>
          {me.isPending ? (
            <Skeleton className="h-12 w-full" />
          ) : (
            <div className="space-y-1 text-sm">
              <p>
                <span className="text-muted-foreground">Name: </span>
                {me.data?.fullName}
              </p>
              <p>
                <span className="text-muted-foreground">Email: </span>
                {me.data?.email}
              </p>
              <p>
                <span className="text-muted-foreground">Role: </span>
                {me.data?.role}
              </p>
            </div>
          )}
        </Card>

        <Card className="space-y-4 p-6">
          <p className="kicker">Appearance</p>
          <div className="flex gap-2">
            {THEMES.map((t) => (
              <button
                key={t.value}
                onClick={() => setTheme(t.value)}
                className={cn(
                  "border-rule flex flex-1 flex-col items-center gap-2 rounded-md border p-4 text-sm transition-colors",
                  mounted && theme === t.value ? "border-brand bg-accent" : "hover:bg-accent/50",
                )}
              >
                <t.icon className="size-5" />
                {t.label}
              </button>
            ))}
          </div>
        </Card>

        {/* Email verification — only surfaces while unverified so verified
            accounts don't see a permanent "verified" badge cluttering the
            view. The send is rate-limited at the route layer. */}
        {me.data && !me.data.emailVerified && (
          <Card className="flex flex-col gap-3 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <Mail className="text-muted-foreground mt-0.5 size-4" />
              <div>
                <h2 className="font-medium">Verify your email</h2>
                <p className="text-muted-foreground text-sm">
                  We sent a link to <span className="font-medium">{me.data.email}</span>. Use it to
                  confirm your account.
                </p>
              </div>
            </div>
            <Button
              variant="outline"
              onClick={() => resendVerify.mutate()}
              disabled={resendVerify.isPending}
            >
              Resend
            </Button>
          </Card>
        )}

        {/* Active devices — list every session the server believes is alive
            and offer per-row revoke + a bulk "sign out of all other devices"
            action that preserves the current session so the user stays put. */}
        <Card className="space-y-4 p-6">
          <div className="flex items-center justify-between gap-3">
            <p className="kicker">Active devices</p>
            <Button
              variant="ghost"
              size="sm"
              className="text-muted-foreground"
              onClick={() => revokeOthers.mutate()}
              disabled={revokeOthers.isPending || (sessions.data?.length ?? 0) <= 1}
            >
              Sign out of all other devices
            </Button>
          </div>
          {sessions.isPending ? (
            <div className="space-y-2">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : (sessions.data ?? []).length === 0 ? (
            <p className="text-muted-foreground text-sm">No active sessions.</p>
          ) : (
            <ul className="-mx-2 divide-y divide-[color:var(--rule)]">
              {sessions.data!.map((s) => (
                <li key={s.id} className="flex items-center gap-3 px-2 py-3">
                  <Smartphone className="text-muted-foreground size-4 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {s.userAgent || "Unknown device"}
                      {s.current && (
                        <span className="text-brand ml-2 text-xs font-medium">· This device</span>
                      )}
                    </p>
                    <p className="text-muted-foreground font-mono text-xs">
                      Active {formatRelative(s.lastUsedAt)}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-muted-foreground hover:text-destructive"
                    onClick={() => revoke.mutate({ sessionId: s.id })}
                    disabled={s.current || revoke.isPending}
                    aria-label="Revoke session"
                  >
                    <X className="size-4" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* Mirror the verify-email card's layout: stack on mobile, side-by-side
            from sm up. The base Card has `flex flex-col` baked in, so the row
            arrangement must be opt-in via `sm:flex-row` — otherwise the button
            sits centered below the title instead of right-aligned next to it. */}
        <Card className="flex flex-col gap-3 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-medium">Sign out</h2>
            <p className="text-muted-foreground text-sm">End your current session.</p>
          </div>
          <Button variant="outline" onClick={() => logout.mutate()} disabled={logout.isPending}>
            <LogOut className="size-4" /> Sign out
          </Button>
        </Card>
      </div>
    </div>
  );
}
