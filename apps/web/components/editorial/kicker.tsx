import { cn } from "~/lib/utils";

/**
 * Layer 3 — graphic interruption. A tiny mono signage label (uppercase, wide
 * tracking) used as an editorial kicker above titles, a caption, or an
 * annotation. The quiet technical voice that breaks the SaaS rhythm.
 */
export function Kicker({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <span className={cn("kicker", className)}>{children}</span>;
}
