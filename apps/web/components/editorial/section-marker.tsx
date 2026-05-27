import { cn } from "~/lib/utils";

/**
 * An editorial chapter marker — a numbered mono index, a hairline rule that runs
 * out across the column, and an optional label. Borrows the cadence of manga
 * chapter pages and magazine section breaks. Use to open a scene, not a section.
 */
export function SectionMarker({
  index,
  label,
  className,
}: {
  index: string;
  label?: string;
  className?: string;
}) {
  return (
    <div className={cn("flex items-center gap-4", className)}>
      <span className="kicker text-foreground/70">{index}</span>
      <span aria-hidden className="bg-rule h-px flex-1" />
      {label && <span className="kicker">{label}</span>}
    </div>
  );
}
