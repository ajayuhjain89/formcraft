import type { Metadata } from "next";
import { Logo } from "~/components/brand/logo";
import { AmbientBackdrop } from "~/components/atmosphere/ambient-backdrop";

// Title template covers per-page metadata gaps for the client pages under
// this route group (forgot-password, reset-password/[token], verify-email/
// [token]). Per-page `metadata` overrides this when present.
export const metadata: Metadata = {
  title: { default: "Formcraft", template: "%s · Formcraft" },
  robots: { index: false, follow: false },
};

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center gap-8 p-4">
      <AmbientBackdrop />
      <div className="flex flex-col items-center gap-3">
        <Logo className="text-xl" />
        <p className="kicker">The thoughtful form studio</p>
      </div>
      <div className="bg-card shadow-depth w-full max-w-sm rounded-2xl p-6 sm:p-8">
        {children}
      </div>
    </div>
  );
}
