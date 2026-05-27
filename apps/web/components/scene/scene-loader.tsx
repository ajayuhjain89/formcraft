import { Crane } from "~/components/brand/crane";
import { AmbientBackdrop } from "~/components/atmosphere/ambient-backdrop";
import { cn } from "~/lib/utils";

/**
 * A calm, authored waiting state — never a bare spinner. The crane drifts over
 * the ambient backdrop while a quiet mono line names what's happening. Used for
 * route-level loading.tsx fallbacks and async transitions. Server-safe (no
 * hooks); motion is CSS and is disabled under prefers-reduced-motion.
 */
export function SceneLoader({
  message = "One moment",
  className,
}: {
  message?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative flex min-h-[70vh] flex-col items-center justify-center gap-6 px-6 text-center",
        className,
      )}
    >
      <AmbientBackdrop />
      <Crane className="text-brand/70 motif-float size-12" />
      <p className="kicker">{message}</p>
    </div>
  );
}
