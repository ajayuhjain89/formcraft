import Link from "next/link";
import { Logo } from "~/components/brand/logo";
import { Button } from "~/components/ui/button";
import { Crane } from "~/components/brand/crane";
import { AmbientBackdrop } from "~/components/atmosphere/ambient-backdrop";

export default function NotFound() {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center gap-6 p-8 text-center">
      <AmbientBackdrop />
      <Logo />
      <Crane className="text-brand motif-float size-12 opacity-90" />
      <div className="space-y-2">
        <p className="font-display text-7xl leading-none">404</p>
        <h1 className="text-xl font-medium">This page folded away</h1>
        <p className="text-muted-foreground mx-auto max-w-sm text-sm">
          This page doesn&apos;t exist, or it moved somewhere else. Let&apos;s get you back.
        </p>
      </div>
      <Button asChild>
        <Link href="/">Back to Formcraft</Link>
      </Button>
    </div>
  );
}
