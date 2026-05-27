import { cn } from "~/lib/utils";

/**
 * Editorial scene header (replaces the admin-panel border-b bar). A quiet mono
 * kicker sits above a calm sans title; actions align to the baseline. No hard
 * divider — breathing room and the kicker do the structuring.
 */
export function PageHeader({
  title,
  description,
  kicker,
  children,
  className,
}: {
  title: string;
  description?: string;
  kicker?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-6 px-4 pb-8 pt-8 sm:flex-row sm:items-end sm:justify-between md:px-10 md:pt-12",
        className,
      )}
    >
      <div className="space-y-3">
        {kicker && <p className="kicker">{kicker}</p>}
        <h1 className="text-[1.7rem] font-medium leading-none tracking-tight">{title}</h1>
        {description && (
          <p className="text-muted-foreground max-w-prose text-sm leading-relaxed">{description}</p>
        )}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}
