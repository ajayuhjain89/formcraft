import Link from "next/link";
import { ArrowUpRight, Loader2 } from "lucide-react";
import { getTheme } from "@repo/forms";
import type { RouterOutputs } from "@repo/trpc/client";
import { Card } from "~/components/ui/card";
import { WorldScene } from "~/components/scene/world-scene";
import { cn } from "~/lib/utils";

type GalleryItem = RouterOutputs["public"]["explore"]["items"][number];
type Cta = { label: string; href?: string; onClick?: () => void; pending?: boolean };

/**
 * One authored poster object that fills its container, so a parent grid can
 * give posters aligned relationships (a real editorial spread, not floating
 * blocks). Title, action and metadata are composed into the world's lower
 * atmosphere — the action is a quiet left-aligned mono line, never an ecommerce
 * footer row. The whole poster is the target; on hover the world drifts + warms.
 */
export function GalleryCard({
  card,
  cta,
  featured = false,
}: {
  card: GalleryItem;
  cta: Cta;
  featured?: boolean;
}) {
  const theme = getTheme(card.theme);
  const bg = theme.colors.background;
  const ink = theme.colors.foreground;
  const display = theme.displayFont ?? theme.font;

  return (
    <Card
      className="group relative flex h-full w-full flex-col overflow-hidden p-0"
      style={{ background: bg, color: ink }}
    >
      <WorldScene
        theme={theme}
        className="transition-transform duration-[1400ms] ease-out group-hover:scale-[1.04]"
      />
      {/* Hover: a neutral luminance lift from the top edge — no brand-color glow. */}
      <div
        aria-hidden
        className="absolute inset-0 opacity-0 transition-opacity duration-700 group-hover:opacity-100"
        style={{ background: "radial-gradient(120% 80% at 50% 0%, oklch(1 0 0 / 0.06), transparent 60%)" }}
      />
      {/* atmospheric floor — featured is scrimmed from the lower-left so the world
          breathes on the right; others fade up from the base */}
      <div
        aria-hidden
        className="absolute inset-0"
        style={{
          background: featured
            ? `linear-gradient(58deg, ${bg} 26%, ${bg}d0 48%, ${bg}00 78%)`
            : `linear-gradient(to top, ${bg} 4%, ${bg}cc 28%, ${bg}00 60%)`,
        }}
      />

      <span
        className="absolute left-6 top-6 font-mono text-[10px] uppercase tracking-[0.24em]"
        style={{ color: theme.colors.mutedForeground }}
      >
        {card.templateCategory ?? theme.name}
      </span>
      <span
        className="absolute right-6 top-6 size-2 rounded-full"
        style={{ background: theme.colors.primary }}
      />

      <div className={cn("relative mt-auto p-6", featured ? "md:max-w-md md:p-8" : "")}>
        <p className="font-mono text-[10px] uppercase tracking-[0.22em] opacity-55">{theme.name}</p>
        <h3
          className={cn("mt-3 leading-[1.03]", featured ? "text-4xl md:text-[3.4rem]" : "text-[1.55rem]")}
          style={{ fontFamily: display }}
        >
          {card.title}
        </h3>
        {card.description && (
          <p
            className={cn(
              "mt-3 text-sm leading-relaxed opacity-65",
              featured ? "max-w-sm" : "line-clamp-1",
            )}
          >
            {card.description}
          </p>
        )}
        <div className="mt-6 flex items-center gap-3 font-mono text-[11px]">
          <span
            className="inline-flex items-center gap-1.5 font-medium uppercase tracking-[0.14em] transition-all duration-300 group-hover:gap-2.5"
            style={{ color: theme.colors.primary }}
          >
            {cta.pending && <Loader2 className="size-3.5 animate-spin" />}
            {cta.label}
            <ArrowUpRight className="size-3.5" />
          </span>
          <span aria-hidden className="opacity-30">
            /
          </span>
          <span className="tracking-wide opacity-55">
            {card.fieldCount} fields
            {card.responseCount > 0 ? ` · ${card.responseCount} replies` : ""}
          </span>
        </div>
      </div>

      {cta.href ? (
        <Link href={cta.href} aria-label={cta.label} className="absolute inset-0 z-10" />
      ) : (
        <button
          type="button"
          onClick={cta.onClick}
          disabled={cta.pending}
          aria-label={cta.label}
          className="absolute inset-0 z-10"
        />
      )}
    </Card>
  );
}
